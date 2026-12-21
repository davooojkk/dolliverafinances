/**
 * Coordinador de la app: único dueño del estado y de las acciones.
 * Flujo: acción → (cálculos + storage) → estado → notifica → render.
 */

import {
  COLOR_CATEGORIA_DEFAULT,
  INTERVALO_COTIZACIONES_MS,
  MONEDA_TASAS,
  MONEDAS_CURADAS,
  TEMAS,
  TIPOS_REGLA_INVERSION,
  VERSION_ESQUEMA,
  VISTAS,
  VISTA_INICIAL,
} from './config.js';
import {
  filasPresupuesto,
  totalDiferencia,
  totalGastado,
  totalPresupuesto,
} from './calculos/agregados.js';
import { resumenGastosFijos, resumenPendientes } from './calculos/fijos.js';
import { sincronizarPendientes } from './calculos/pendientes.js';
import {
  ORDENES_GASTOS,
  filtrarGastos,
  ordenarGastos,
  totalGastosEnBase,
} from './calculos/gastos.js';
import { convertir } from './calculos/moneda.js';
import { indicadoresMes, montoEnBase } from './calculos/totales.js';
import { borrarEstado, cargarEstado, guardarEstado } from './storage/almacen.js';
import { obtenerCotizacionesUSD } from './storage/cotizaciones.js';
import { crearEstadoInicial, crearMes, normalizarEstado } from './storage/esquema.js';
import { generarBackupJson, generarCsvGastos } from './storage/exportar.js';
import { migrar } from './storage/migraciones.js';
import { descargarArchivo } from './util/descargas.js';
import {
  claveMesDeFecha,
  esClaveMesValida,
  esFechaValida,
  hoyIso,
  mesActual,
} from './util/fechas.js';
import { crearId } from './util/id.js';
import {
  centavosDesdeTexto,
  numeroNoNegativoDesdeTexto,
  tasaDesdeTexto,
} from './util/montos.js';

const DURACION_AVISO = 4500;
const DURACION_AVISO_UNDO = 8000;

const FILTROS_GASTOS_INICIALES = {
  categoriaId: '',
  moneda: '',
  texto: '',
  orden: 'fecha-desc',
};

const SIN_CONFIRMACIONES = {
  confirmarBorrado: null,
  confirmarBorradoIngreso: null,
  confirmarBorradoFijo: null,
  confirmarBorradoCategoria: null,
  confirmarBorradoPlantilla: null,
};

const PATRON_COLOR = /^#[0-9a-f]{6}$/i;

/** @type {object|null} */
let estado = null;
const suscriptores = new Set();
let secuenciaAvisos = 0;
let temporizadorAviso = null;
let temporizadorCotizaciones = null;
let intervaloCotizaciones = null;
let falloApiAvisado = false;
/** @type {{ clave: string, coleccion: string, item: object, indice: number, etiqueta: string }|null} */
let ultimoBorrado = null;

function notificar() {
  if (!estado) return;

  const derivado = construirDerivado(estado.datos, estado.ui);
  const estadoVista = { ...estado, derivado };

  for (const suscriptor of suscriptores) suscriptor(estadoVista);
}

/**
 * Calcula los datos derivados que consumen las vistas (no se persisten).
 */
function construirDerivado(datos, ui) {
  const { ajustes, meses } = datos;
  const mes = meses[ui.mes] ?? null;
  const gastosMes = mes?.gastos ?? [];
  const filtrados = ordenarGastos(
    filtrarGastos(gastosMes, ui.filtrosGastos),
    ui.filtrosGastos.orden,
    ajustes,
  );
  const filas = filasPresupuesto(mes, ajustes);
  const indicadores = indicadoresMes(mes, ajustes);
  const conMontoBase = (lista) => lista.map((movimiento) => ({
    ...movimiento,
    montoBase: montoEnBase(movimiento, ajustes),
  }));
  const recurrentes = conMontoBase(mes?.ingresosRecurrentes ?? []);
  const extras = conMontoBase(mes?.ingresosExtra ?? []);

  const categoriasConMovimientos = ajustes.categorias
    .filter((categoria) => Object.values(meses).some((guardado) => (
      (guardado?.gastos ?? []).some((gasto) => gasto.categoriaId === categoria.id)
    )))
    .map((categoria) => categoria.id);

  return {
    mes: {
      existe: Boolean(mes),
      indicadores,
      filas,
      totales: {
        presupuesto: totalPresupuesto(filas),
        gastado: totalGastado(filas),
        diferencia: totalDiferencia(filas),
      },
      gastos: conMontoBase([...gastosMes].sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)))),
    },
    gastos: {
      cantidadTotal: gastosMes.length,
      filtrados: conMontoBase(filtrados),
      totalBase: totalGastosEnBase(filtrados, ajustes),
    },
    ingresos: {
      existe: Boolean(mes),
      recurrentes,
      extras,
      totalRecurrente: indicadores.ingresosRecurrentes,
      totalExtra: indicadores.ingresosExtra,
      total: indicadores.ingresos,
    },
    fijos: {
      existe: Boolean(mes),
      gastos: mes?.gastosFijos ?? [],
      pendientes: mes?.pagosPendientes ?? [],
      resumen: resumenGastosFijos(mes),
      resumenPendientes: resumenPendientes(mes),
    },
    ajustes: {
      categoriasConMovimientos,
    },
  };
}

/**
 * Suscribe una función al estado. Se ejecuta en cada cambio.
 * @param {(estado: object) => void} suscriptor
 * @returns {() => void} Función para desuscribirse.
 */
export function suscribir(suscriptor) {
  suscriptores.add(suscriptor);
  if (estado) suscriptor({ ...estado, derivado: construirDerivado(estado.datos, estado.ui) });
  return () => suscriptores.delete(suscriptor);
}

/** Estado actual completo (datos persistidos + estado de la UI). */
export function obtenerEstado() {
  return estado;
}

/** Datos persistidos del estado actual. */
export function obtenerDatos() {
  return estado?.datos ?? null;
}

/**
 * Arranca la app: carga el estado persistido y prepara la UI.
 * Persiste el estado inicial la primera vez.
 */
export function iniciarApp() {
  const { datos } = cargarEstado();

  estado = {
    datos,
    ui: {
      vista: VISTA_INICIAL,
      mes: mesActual(),
      aviso: null,
      modal: null,
      masAbierto: false,
      ...SIN_CONFIRMACIONES,
      filtrosGastos: { ...FILTROS_GASTOS_INICIALES },
      anioHistorial: null,
      cotizaciones: { cargando: false, error: null },
    },
  };

  notificar();
}

/**
 * Reemplaza los datos persistidos y aplica cambios de UI de forma atómica.
 * Si el guardado falla, el estado previo queda intacto.
 */
function reemplazarDatos(siguientes, cambiosUi = {}) {
  if (!estado) return false;

  const conPendientes = {
    ...siguientes,
    meses: sincronizarPendientes(siguientes.meses),
  };

  if (!guardarEstado(conPendientes)) {
    avisar('No se pudieron guardar los cambios en este navegador.', 'error');
    return false;
  }

  estado = {
    ...estado,
    datos: conPendientes,
    ui: { ...estado.ui, ...cambiosUi },
  };
  notificar();
  return true;
}

/**
 * Aplica una transformación inmutable a los datos y persiste el resultado.
 */
function actualizarDatos(transformacion) {
  if (!estado) return false;

  const siguientes = transformacion(estado.datos);
  if (!siguientes || siguientes === estado.datos) return false;

  return reemplazarDatos(siguientes);
}

/**
 * Muestra un aviso temporal en la interfaz y programa su cierre.
 * @param {string} mensaje
 * @param {'info'|'exito'|'error'} tipo
 * @param {{ etiqueta: string, accion: string }|null} accion Acción opcional (por ejemplo, Deshacer).
 * @param {number} duracionMs Tiempo visible; `0` lo deja fijo hasta descartarlo.
 */
export function avisar(mensaje, tipo = 'info', accion = null, duracionMs = DURACION_AVISO) {
  if (!estado) return;

  if (temporizadorAviso) {
    clearTimeout(temporizadorAviso);
    temporizadorAviso = null;
  }

  secuenciaAvisos += 1;
  const aviso = { id: secuenciaAvisos, mensaje, tipo, accion };

  estado = { ...estado, ui: { ...estado.ui, aviso } };
  notificar();

  if (duracionMs > 0) programarCierreAviso(aviso.id, duracionMs);
}

function programarCierreAviso(id, duracionMs) {
  temporizadorAviso = setTimeout(() => {
    if (estado?.ui.aviso?.id === id) {
      estado = { ...estado, ui: { ...estado.ui, aviso: null } };
      notificar();
    }
  }, duracionMs);
}

/** Cierra el aviso visible. */
export function descartarAviso() {
  if (!estado?.ui.aviso) return;

  if (temporizadorAviso) {
    clearTimeout(temporizadorAviso);
    temporizadorAviso = null;
  }

  estado = { ...estado, ui: { ...estado.ui, aviso: null } };
  notificar();
}

/** Cambia la vista activa. */
export function cambiarVista(vista) {
  if (!estado || estado.ui.vista === vista) return;
  if (!VISTAS.some((opcion) => opcion.id === vista)) return;

  estado = {
    ...estado,
    ui: {
      ...estado.ui,
      vista,
      modal: null,
      masAbierto: false,
      ...SIN_CONFIRMACIONES,
    },
  };
  notificar();
}

/** Abre la hoja «Más» (solo estado de UI). */
export function abrirMenuMas() {
  if (!estado || estado.ui.masAbierto) return;

  estado = { ...estado, ui: { ...estado.ui, masAbierto: true } };
  notificar();
}

/** Cierra la hoja «Más»; idempotente. */
export function cerrarMenuMas() {
  if (!estado?.ui.masAbierto) return;

  estado = { ...estado, ui: { ...estado.ui, masAbierto: false } };
  notificar();
}

/** Cambia el mes compartido por las vistas que lo usan. */
export function cambiarMes(clave) {
  if (!estado || !esClaveMesValida(clave) || estado.ui.mes === clave) return;

  estado = {
    ...estado,
    ui: {
      ...estado.ui,
      mes: clave,
      modal: null,
      ...SIN_CONFIRMACIONES,
    },
  };
  notificar();
}

/* ------------------------------------------------------------------ */
/* Historial: año seleccionado y apertura de un mes                   */
/* ------------------------------------------------------------------ */

/** Cambia el año visible en la vista Historial. */
export function cambiarAnioHistorial(anio) {
  if (!estado) return false;

  const numero = Number(anio);
  if (!Number.isInteger(numero) || numero < 1900 || numero > 9999) return false;
  if (estado.ui.anioHistorial === numero) return false;

  estado = { ...estado, ui: { ...estado.ui, anioHistorial: numero } };
  notificar();
  return true;
}

/** Abre un mes registrado desde la tabla del Historial. */
export function abrirMesHistorial(clave) {
  if (!estado || !esClaveMesValida(clave)) return false;
  if (!estado.datos.meses[clave]) {
    avisar('Ese mes ya no existe.', 'error');
    return false;
  }

  estado = {
    ...estado,
    ui: {
      ...estado.ui,
      vista: 'mes',
      mes: clave,
      modal: null,
      ...SIN_CONFIRMACIONES,
    },
  };
  notificar();
  return true;
}

/**
 * Actualiza los ajustes de forma parcial y persiste.
 * @param {object} parcial Campos de ajustes a reemplazar.
 * @returns {boolean} `true` si se aplicó y guardó.
 */
export function actualizarAjustes(parcial) {
  if (!parcial || typeof parcial !== 'object') return false;

  return actualizarDatos((datos) => ({
    ...datos,
    ajustes: { ...datos.ajustes, ...parcial },
  }));
}

/* ------------------------------------------------------------------ */
/* Gastos: alta, edición, borrado con deshacer y filtros              */
/* ------------------------------------------------------------------ */

/** Abre el modal de gasto en modo creación o edición. */
export function abrirModalGasto({ modo = 'crear', id = null } = {}) {
  if (!estado) return;

  if (modo === 'editar') {
    const gasto = estado.datos.meses[estado.ui.mes]?.gastos.find((item) => item.id === id);
    if (!gasto) {
      avisar('El gasto ya no existe.', 'error');
      return;
    }
    estado = {
      ...estado,
      ui: {
        ...estado.ui,
        modal: { tipo: 'gasto', modo: 'editar', id, errores: {} },
        ...SIN_CONFIRMACIONES,
      },
    };
  } else {
    estado = {
      ...estado,
      ui: {
        ...estado.ui,
        modal: { tipo: 'gasto', modo: 'crear', id: null, errores: {} },
        ...SIN_CONFIRMACIONES,
      },
    };
  }

  notificar();
}

/** Cierra el modal de gasto sin guardar. */
export function cerrarModalGasto() {
  if (!estado?.ui.modal || estado.ui.modal.tipo !== 'gasto') return;

  estado = { ...estado, ui: { ...estado.ui, modal: null } };
  notificar();
}

/**
 * Valida los campos comunes a gastos e ingresos: fecha, monto, moneda y tasas.
 * @param {object} campos Valores crudos del formulario.
 * @param {object} ajustes Ajustes vigentes.
 * @param {object|null} existente Movimiento en edición, si lo hay.
 */
function validarBaseMovimiento(campos, ajustes, existente) {
  const errores = {};

  const fecha = String(campos?.fecha ?? '').trim();
  if (!esFechaValida(fecha)) errores.fecha = 'Elegí una fecha válida.';

  const monto = centavosDesdeTexto(campos?.monto);
  if (!Number.isFinite(monto) || monto <= 0) {
    errores.monto = 'Ingresá un monto mayor a cero (hasta dos decimales).';
  }

  const moneda = String(campos?.moneda ?? '').toUpperCase();
  const monedaHabilitada = ajustes.monedas.some((item) => item.activa && item.codigo === moneda)
    || (existente && existente.moneda === moneda);
  if (!monedaHabilitada) errores.moneda = 'Elegí una moneda activa.';

  let tasas;
  if (moneda === ajustes.monedaBase) {
    tasas = existente?.tasas ? { ...existente.tasas } : { ...ajustes.tasas.rates };
  } else {
    tasas = existente?.tasas && existente.moneda === moneda
      ? { ...existente.tasas }
      : { ...ajustes.tasas.rates };

    const entradas = campos?.tasas && typeof campos.tasas === 'object' ? campos.tasas : {};
    for (const [codigo, valor] of Object.entries(entradas)) {
      if (!ajustes.monedas.some((item) => item.codigo === codigo)) continue;
      if (String(valor ?? '').trim() === '') {
        if (codigo === moneda || codigo === ajustes.monedaBase) {
          errores.tasas = 'Completá las cotizaciones necesarias: tienen que ser mayores a cero.';
        }
        continue;
      }
      const tasa = tasaDesdeTexto(valor);
      if (Number.isFinite(tasa)) {
        tasas[codigo] = tasa;
      } else {
        errores.tasas = 'Revisá las cotizaciones: tienen que ser mayores a cero.';
      }
    }
    tasas[MONEDA_TASAS] = 1;

    const tasaMovimiento = tasas[moneda];
    const tasaBase = tasas[ajustes.monedaBase];
    const cotizacionesValidas = Number.isFinite(tasaMovimiento) && tasaMovimiento > 0
      && Number.isFinite(tasaBase) && tasaBase > 0;

    if (!cotizacionesValidas) {
      errores.tasas = 'Revisá las cotizaciones: tienen que ser mayores a cero.';
    }
  }

  return { errores, datos: { fecha, monto, moneda, tasas } };
}

/**
 * Valida y normaliza los campos del formulario de gasto.
 * @param {object} campos Valores crudos del formulario.
 * @param {object} ajustes Ajustes vigentes.
 * @param {object|null} existente Gasto en edición, si lo hay.
 */
function validarGasto(campos, ajustes, existente) {
  const { errores, datos } = validarBaseMovimiento(campos, ajustes, existente);

  const descripcion = String(campos?.descripcion ?? '').trim().replace(/\s+/g, ' ');
  if (!descripcion) errores.descripcion = 'Escribí una descripción.';
  else if (descripcion.length > 120) errores.descripcion = 'La descripción admite hasta 120 caracteres.';

  const categoriaId = String(campos?.categoriaId ?? '');
  const categoria = ajustes.categorias.find((item) => item.id === categoriaId);
  const categoriaPermitida = Boolean(categoria)
    && (!categoria.archivada || (existente && existente.categoriaId === categoriaId));
  if (!categoriaPermitida) errores.categoriaId = 'Elegí una categoría activa.';

  return {
    errores,
    datosGasto: { ...datos, descripcion, categoriaId },
  };
}

/** Mes existente más cercano anterior a la clave, para arrastrar pendientes. */
function mesAnteriorDisponible(datos, clave) {
  const anteriores = Object.keys(datos.meses)
    .filter((guardada) => esClaveMesValida(guardada) && guardada < clave)
    .sort();
  return anteriores.length > 0 ? datos.meses[anteriores[anteriores.length - 1]] : null;
}

/** Crea un mes vacío a partir de las plantillas si todavía no existe. */
function conMesCreado(datos, clave) {
  if (datos.meses[clave]) return datos;

  return {
    ...datos,
    meses: {
      ...datos.meses,
      [clave]: crearMes(clave, datos.ajustes, mesAnteriorDisponible(datos, clave)),
    },
  };
}

/**
 * Guarda el modal de gasto abierto (alta o edición).
 * @param {{ fecha: string, descripcion: string, monto: string, moneda: string, categoriaId: string, tasas?: Record<string,string> }} campos
 * @returns {boolean} `true` si se guardó.
 */
export function guardarGasto(campos) {
  if (!estado?.ui.modal || estado.ui.modal.tipo !== 'gasto') return false;

  const modal = estado.ui.modal;
  const { datos } = estado;
  const { ajustes } = datos;
  const claveOrigen = estado.ui.mes;

  const gastoExistente = modal.modo === 'editar'
    ? datos.meses[claveOrigen]?.gastos.find((item) => item.id === modal.id) ?? null
    : null;

  if (modal.modo === 'editar' && !gastoExistente) {
    avisar('El gasto ya no existe.', 'error');
    return false;
  }

  const { errores, datosGasto } = validarGasto(campos, ajustes, gastoExistente);
  if (Object.keys(errores).length > 0) {
    estado = { ...estado, ui: { ...estado.ui, modal: { ...modal, errores } } };
    notificar();
    return false;
  }

  const claveDestino = claveMesDeFecha(datosGasto.fecha);
  let siguientes;

  if (modal.modo === 'crear') {
    const conMes = conMesCreado(datos, claveDestino);
    const mes = conMes.meses[claveDestino];
    const gastoNuevo = { id: crearId(), ...datosGasto };

    siguientes = {
      ...conMes,
      meses: {
        ...conMes.meses,
        [claveDestino]: { ...mes, gastos: [...mes.gastos, gastoNuevo] },
      },
    };
  } else {
    const mesOrigen = datos.meses[claveOrigen];
    const gastoEditado = { ...gastoExistente, ...datosGasto };

    if (claveDestino === claveOrigen) {
      siguientes = {
        ...datos,
        meses: {
          ...datos.meses,
          [claveOrigen]: {
            ...mesOrigen,
            gastos: mesOrigen.gastos.map((item) => (item.id === gastoEditado.id ? gastoEditado : item)),
          },
        },
      };
    } else {
      const sinGasto = {
        ...datos,
        meses: {
          ...datos.meses,
          [claveOrigen]: {
            ...mesOrigen,
            gastos: mesOrigen.gastos.filter((item) => item.id !== gastoEditado.id),
          },
        },
      };
      const conDestino = conMesCreado(sinGasto, claveDestino);
      const mesDestino = conDestino.meses[claveDestino];

      siguientes = {
        ...conDestino,
        meses: {
          ...conDestino.meses,
          [claveDestino]: { ...mesDestino, gastos: [...mesDestino.gastos, gastoEditado] },
        },
      };
    }
  }

  const guardado = reemplazarDatos(siguientes, {
    mes: claveDestino,
    modal: null,
    ...SIN_CONFIRMACIONES,
  });
  if (!guardado) return false;

  avisar(modal.modo === 'crear' ? 'Gasto agregado.' : 'Gasto actualizado.', 'exito');
  return true;
}

/** Pide confirmación integrada para eliminar un gasto del mes activo. */
export function pedirConfirmarBorrado(id) {
  if (!estado) return;

  const existe = estado.datos.meses[estado.ui.mes]?.gastos.some((gasto) => gasto.id === id);
  if (!existe) return;

  estado = { ...estado, ui: { ...estado.ui, confirmarBorrado: id } };
  notificar();
}

/** Cancela la confirmación de borrado. */
export function cancelarConfirmarBorrado() {
  if (!estado?.ui.confirmarBorrado) return;

  estado = { ...estado, ui: { ...estado.ui, confirmarBorrado: null } };
  notificar();
}

/**
 * Elimina el gasto confirmado y guarda una copia para deshacer.
 * @returns {boolean}
 */
export function confirmarEliminarGasto(id) {
  if (!estado) return false;

  const clave = estado.ui.mes;
  const mes = estado.datos.meses[clave];
  const indice = mes?.gastos.findIndex((gasto) => gasto.id === id) ?? -1;

  if (indice < 0) {
    avisar('El gasto ya no existe.', 'error');
    return false;
  }

  const gasto = mes.gastos[indice];
  const siguientes = {
    ...estado.datos,
    meses: {
      ...estado.datos.meses,
      [clave]: { ...mes, gastos: mes.gastos.filter((item) => item.id !== id) },
    },
  };

  if (!reemplazarDatos(siguientes, { confirmarBorrado: null })) return false;

  ultimoBorrado = { clave, coleccion: 'gastos', item: gasto, indice, etiqueta: 'Gasto' };
  avisar(
    'Gasto eliminado.',
    'info',
    { etiqueta: 'Deshacer', accion: 'deshacer-eliminar-gasto' },
    DURACION_AVISO_UNDO,
  );
  return true;
}

/** Restaura el último movimiento eliminado (gasto o ingreso) en su mes y posición originales. */
export function deshacerEliminar() {
  if (!estado) return;

  if (!ultimoBorrado) {
    descartarAviso();
    return;
  }

  const { clave, coleccion, item, indice, etiqueta } = ultimoBorrado;
  const mes = estado.datos.meses[clave];

  if (!mes) {
    ultimoBorrado = null;
    avisar('No se pudo deshacer: el mes ya no existe.', 'error');
    return;
  }

  const lista = mes[coleccion] ?? [];

  if (lista.some((elemento) => elemento.id === item.id)) {
    ultimoBorrado = null;
    descartarAviso();
    return;
  }

  const actualizada = [...lista];
  actualizada.splice(Math.min(Math.max(0, indice), actualizada.length), 0, item);

  const siguientes = {
    ...estado.datos,
    meses: { ...estado.datos.meses, [clave]: { ...mes, [coleccion]: actualizada } },
  };

  ultimoBorrado = null;
  if (reemplazarDatos(siguientes)) avisar(`${etiqueta} restaurado.`, 'exito');
}

/**
 * Actualiza los filtros y el orden de la vista Gastos (estado de UI).
 * @param {{ categoriaId?: string, moneda?: string, texto?: string, orden?: string }} parcial
 */
export function actualizarFiltrosGastos(parcial) {
  if (!estado || !parcial || typeof parcial !== 'object') return;

  const filtros = { ...estado.ui.filtrosGastos, ...parcial };

  if (!ORDENES_GASTOS.includes(filtros.orden)) filtros.orden = FILTROS_GASTOS_INICIALES.orden;
  filtros.categoriaId = typeof filtros.categoriaId === 'string' ? filtros.categoriaId : '';
  filtros.moneda = typeof filtros.moneda === 'string' ? filtros.moneda : '';
  filtros.texto = typeof filtros.texto === 'string' ? filtros.texto : '';

  estado = { ...estado, ui: { ...estado.ui, filtrosGastos: filtros } };
  notificar();
}

/* ------------------------------------------------------------------ */
/* Presupuestos por mes y categoría                                   */
/* ------------------------------------------------------------------ */

/**
 * Actualiza el presupuesto de una categoría en el mes activo.
 * Crea el mes si todavía no existe (primer dato del mes).
 * @param {string} categoriaId
 * @param {string} valorTexto Texto crudo del input.
 * @returns {boolean}
 */
export function actualizarPresupuesto(categoriaId, valorTexto) {
  if (!estado) return false;

  const { ajustes } = estado.datos;
  if (!ajustes.categorias.some((categoria) => categoria.id === categoriaId)) return false;

  const clave = estado.ui.mes;
  const centavos = centavosDesdeTexto(valorTexto);

  if (!Number.isFinite(centavos) || centavos < 0) {
    avisar('El presupuesto tiene que ser un monto mayor o igual a cero.', 'error');
    notificar();
    return false;
  }

  const mesActualGuardado = estado.datos.meses[clave];
  if (mesActualGuardado && (mesActualGuardado.presupuestos[categoriaId] ?? 0) === centavos) {
    return false;
  }

  const conMes = conMesCreado(estado.datos, clave);
  const mes = conMes.meses[clave];
  const siguientes = {
    ...conMes,
    meses: {
      ...conMes.meses,
      [clave]: {
        ...mes,
        presupuestos: { ...mes.presupuestos, [categoriaId]: centavos },
      },
    },
  };

  return reemplazarDatos(siguientes);
}

/* ------------------------------------------------------------------ */
/* Ingresos: recurrentes y extra                                      */
/* ------------------------------------------------------------------ */

function coleccionIngreso(clase) {
  return clase === 'recurrente' ? 'ingresosRecurrentes' : 'ingresosExtra';
}

/** Abre el modal de ingreso (recurrente o extra) en modo creación o edición. */
export function abrirModalIngreso({ modo = 'crear', clase = 'extra', id = null } = {}) {
  if (!estado) return;

  const tipoClase = clase === 'recurrente' ? 'recurrente' : 'extra';

  if (modo === 'editar') {
    const lista = estado.datos.meses[estado.ui.mes]?.[coleccionIngreso(tipoClase)] ?? [];
    const ingreso = lista.find((item) => item.id === id);
    if (!ingreso) {
      avisar('El ingreso ya no existe.', 'error');
      return;
    }
    estado = {
      ...estado,
      ui: {
        ...estado.ui,
        modal: { tipo: 'ingreso', clase: tipoClase, modo: 'editar', id, errores: {} },
        ...SIN_CONFIRMACIONES,
      },
    };
  } else {
    estado = {
      ...estado,
      ui: {
        ...estado.ui,
        modal: { tipo: 'ingreso', clase: tipoClase, modo: 'crear', id: null, errores: {} },
        ...SIN_CONFIRMACIONES,
      },
    };
  }

  notificar();
}

/** Cierra el modal de ingreso sin guardar. */
export function cerrarModalIngreso() {
  if (!estado?.ui.modal || estado.ui.modal.tipo !== 'ingreso') return;

  estado = { ...estado, ui: { ...estado.ui, modal: null } };
  notificar();
}

function validarIngreso(campos, ajustes, existente, clase) {
  const { errores, datos } = validarBaseMovimiento(campos, ajustes, existente);

  if (clase === 'recurrente') {
    const nombre = String(campos?.nombre ?? '').trim().replace(/\s+/g, ' ');
    if (!nombre) errores.nombre = 'Escribí un nombre.';
    else if (nombre.length > 120) errores.nombre = 'El nombre admite hasta 120 caracteres.';
    return { errores, datosIngreso: { ...datos, nombre } };
  }

  const descripcion = String(campos?.descripcion ?? '').trim().replace(/\s+/g, ' ');
  if (!descripcion) errores.descripcion = 'Escribí una descripción.';
  else if (descripcion.length > 120) errores.descripcion = 'La descripción admite hasta 120 caracteres.';
  return { errores, datosIngreso: { ...datos, descripcion } };
}

/**
 * Guarda el modal de ingreso abierto (alta o edición).
 * @param {{ fecha: string, nombre?: string, descripcion?: string, monto: string, moneda: string, tasas?: Record<string,string> }} campos
 * @returns {boolean} `true` si se guardó.
 */
export function guardarIngreso(campos) {
  if (!estado?.ui.modal || estado.ui.modal.tipo !== 'ingreso') return false;

  const modal = estado.ui.modal;
  const { datos } = estado;
  const { ajustes } = datos;
  const claveOrigen = estado.ui.mes;
  const coleccion = coleccionIngreso(modal.clase);

  const existente = modal.modo === 'editar'
    ? datos.meses[claveOrigen]?.[coleccion]?.find((item) => item.id === modal.id) ?? null
    : null;

  if (modal.modo === 'editar' && !existente) {
    avisar('El ingreso ya no existe.', 'error');
    return false;
  }

  const { errores, datosIngreso } = validarIngreso(campos, ajustes, existente, modal.clase);
  if (Object.keys(errores).length > 0) {
    estado = { ...estado, ui: { ...estado.ui, modal: { ...modal, errores } } };
    notificar();
    return false;
  }

  const claveDestino = claveMesDeFecha(datosIngreso.fecha);
  let siguientes;

  if (modal.modo === 'crear') {
    const conMes = conMesCreado(datos, claveDestino);
    const mes = conMes.meses[claveDestino];
    const nuevo = { id: crearId(), ...datosIngreso };

    siguientes = {
      ...conMes,
      meses: {
        ...conMes.meses,
        [claveDestino]: { ...mes, [coleccion]: [...(mes[coleccion] ?? []), nuevo] },
      },
    };
  } else {
    const mesOrigen = datos.meses[claveOrigen];
    const editado = { ...existente, ...datosIngreso };

    if (claveDestino === claveOrigen) {
      siguientes = {
        ...datos,
        meses: {
          ...datos.meses,
          [claveOrigen]: {
            ...mesOrigen,
            [coleccion]: (mesOrigen[coleccion] ?? []).map((item) => (
              item.id === editado.id ? editado : item
            )),
          },
        },
      };
    } else {
      const sinIngreso = {
        ...datos,
        meses: {
          ...datos.meses,
          [claveOrigen]: {
            ...mesOrigen,
            [coleccion]: (mesOrigen[coleccion] ?? []).filter((item) => item.id !== editado.id),
          },
        },
      };
      const conDestino = conMesCreado(sinIngreso, claveDestino);
      const mesDestino = conDestino.meses[claveDestino];

      siguientes = {
        ...conDestino,
        meses: {
          ...conDestino.meses,
          [claveDestino]: {
            ...mesDestino,
            [coleccion]: [...(mesDestino[coleccion] ?? []), editado],
          },
        },
      };
    }
  }

  const guardado = reemplazarDatos(siguientes, {
    mes: claveDestino,
    modal: null,
    ...SIN_CONFIRMACIONES,
  });
  if (!guardado) return false;

  const etiqueta = modal.clase === 'recurrente' ? 'Ingreso recurrente' : 'Ingreso extra';
  avisar(modal.modo === 'crear' ? `${etiqueta} agregado.` : 'Ingreso actualizado.', 'exito');
  return true;
}

/** Pide confirmación integrada para eliminar un ingreso del mes activo. */
export function pedirConfirmarBorradoIngreso(clase, id) {
  if (!estado) return;

  const tipoClase = clase === 'recurrente' ? 'recurrente' : 'extra';
  const lista = estado.datos.meses[estado.ui.mes]?.[coleccionIngreso(tipoClase)] ?? [];
  if (!lista.some((ingreso) => ingreso.id === id)) return;

  estado = { ...estado, ui: { ...estado.ui, confirmarBorradoIngreso: { clase: tipoClase, id } } };
  notificar();
}

/** Cancela la confirmación de borrado de un ingreso. */
export function cancelarConfirmarBorradoIngreso() {
  if (!estado?.ui.confirmarBorradoIngreso) return;

  estado = { ...estado, ui: { ...estado.ui, confirmarBorradoIngreso: null } };
  notificar();
}

/**
 * Elimina el ingreso confirmado y guarda una copia para deshacer.
 * @returns {boolean}
 */
export function confirmarEliminarIngreso(clase, id) {
  if (!estado) return false;

  const tipoClase = clase === 'recurrente' ? 'recurrente' : 'extra';
  const coleccion = coleccionIngreso(tipoClase);
  const clave = estado.ui.mes;
  const mes = estado.datos.meses[clave];
  const lista = mes?.[coleccion] ?? [];
  const indice = lista.findIndex((ingreso) => ingreso.id === id);

  if (indice < 0) {
    avisar('El ingreso ya no existe.', 'error');
    return false;
  }

  const ingreso = lista[indice];
  const siguientes = {
    ...estado.datos,
    meses: {
      ...estado.datos.meses,
      [clave]: { ...mes, [coleccion]: lista.filter((item) => item.id !== id) },
    },
  };

  if (!reemplazarDatos(siguientes, { confirmarBorradoIngreso: null })) return false;

  ultimoBorrado = { clave, coleccion, item: ingreso, indice, etiqueta: 'Ingreso' };
  avisar(
    'Ingreso eliminado.',
    'info',
    { etiqueta: 'Deshacer', accion: 'deshacer-eliminar-ingreso' },
    DURACION_AVISO_UNDO,
  );
  return true;
}

/* ------------------------------------------------------------------ */
/* Inversión: regla global, override por mes e invertido manual       */
/* ------------------------------------------------------------------ */

/**
 * Guarda la regla de inversión global desde Ajustes.
 * @param {'porcentaje'|'fijo'} tipo
 * @param {string} valorTexto
 * @returns {boolean}
 */
export function guardarReglaInversionGlobal(tipo, valorTexto) {
  if (!estado) return false;

  if (!TIPOS_REGLA_INVERSION.includes(tipo)) {
    avisar('Elegí un tipo de regla válido.', 'error');
    return false;
  }

  let valor;
  if (tipo === 'fijo') {
    valor = centavosDesdeTexto(valorTexto);
    if (!Number.isFinite(valor) || valor < 0) {
      avisar('El monto fijo tiene que ser un número mayor o igual a cero.', 'error');
      return false;
    }
  } else {
    valor = numeroNoNegativoDesdeTexto(valorTexto);
    if (!Number.isFinite(valor)) {
      avisar('El porcentaje tiene que ser un número mayor o igual a cero.', 'error');
      return false;
    }
  }

  const actual = estado.datos.ajustes.reglaInversion;
  if (actual?.tipo === tipo && actual?.valor === valor) return false;

  const guardado = actualizarDatos((datos) => ({
    ...datos,
    ajustes: { ...datos.ajustes, reglaInversion: { tipo, valor } },
  }));
  if (guardado) avisar('Regla de inversión global actualizada.', 'exito');
  return guardado;
}

/**
 * Elige la regla del mes activo: `global` quita el override; `porcentaje` o `fijo` lo crean.
 * @param {'global'|'porcentaje'|'fijo'} modo
 * @returns {boolean}
 */
export function establecerTipoReglaMes(modo) {
  if (!estado) return false;
  if (!['global', 'porcentaje', 'fijo'].includes(modo)) return false;

  const clave = estado.ui.mes;
  const mesActualGuardado = estado.datos.meses[clave];

  if (modo === 'global') {
    if (!mesActualGuardado || mesActualGuardado.inversion.reglaOverride === null) return false;
    return reemplazarDatos({
      ...estado.datos,
      meses: {
        ...estado.datos.meses,
        [clave]: {
          ...mesActualGuardado,
          inversion: { ...mesActualGuardado.inversion, reglaOverride: null },
        },
      },
    });
  }

  const conMes = conMesCreado(estado.datos, clave);
  const mes = conMes.meses[clave];
  const overrideActual = mes.inversion.reglaOverride;
  const global = estado.datos.ajustes.reglaInversion;

  let valor = 0;
  if (overrideActual?.tipo === modo) valor = overrideActual.valor;
  else if (global?.tipo === modo) valor = global.valor;

  if (overrideActual?.tipo === modo && overrideActual.valor === valor) return false;

  const siguientes = {
    ...conMes,
    meses: {
      ...conMes.meses,
      [clave]: {
        ...mes,
        inversion: { ...mes.inversion, reglaOverride: { tipo: modo, valor } },
      },
    },
  };

  return reemplazarDatos(siguientes);
}

/**
 * Actualiza el valor de la regla override del mes activo.
 * @param {string} valorTexto
 * @returns {boolean}
 */
export function actualizarValorReglaMes(valorTexto) {
  if (!estado) return false;

  const clave = estado.ui.mes;
  const mes = estado.datos.meses[clave];
  const override = mes?.inversion.reglaOverride;

  if (!mes || !override) return false;

  let valor;
  if (override.tipo === 'fijo') {
    valor = centavosDesdeTexto(valorTexto);
    if (!Number.isFinite(valor) || valor < 0) {
      avisar('El monto fijo tiene que ser un número mayor o igual a cero.', 'error');
      return false;
    }
  } else {
    valor = numeroNoNegativoDesdeTexto(valorTexto);
    if (!Number.isFinite(valor)) {
      avisar('El porcentaje tiene que ser un número mayor o igual a cero.', 'error');
      return false;
    }
  }

  if (override.valor === valor) return false;

  return reemplazarDatos({
    ...estado.datos,
    meses: {
      ...estado.datos.meses,
      [clave]: {
        ...mes,
        inversion: { ...mes.inversion, reglaOverride: { ...override, valor } },
      },
    },
  });
}

/**
 * Actualiza el monto invertido manualmente en el mes activo (moneda base).
 * @param {string} valorTexto
 * @returns {boolean}
 */
export function actualizarInvertidoMes(valorTexto) {
  if (!estado) return false;

  const clave = estado.ui.mes;
  const mes = estado.datos.meses[clave];
  if (!mes) return false;

  const valor = centavosDesdeTexto(valorTexto);
  if (!Number.isFinite(valor) || valor < 0) {
    avisar('El monto invertido tiene que ser un número mayor o igual a cero.', 'error');
    return false;
  }

  if ((mes.inversion.invertido ?? 0) === valor) return false;

  return reemplazarDatos({
    ...estado.datos,
    meses: {
      ...estado.datos.meses,
      [clave]: {
        ...mes,
        inversion: { ...mes.inversion, invertido: valor },
      },
    },
  });
}

/* ------------------------------------------------------------------ */
/* Gastos fijos del mes y pendientes de meses anteriores              */
/* ------------------------------------------------------------------ */

function validarFijo(campos) {
  const errores = {};
  const nombre = String(campos?.nombre ?? '').trim().replace(/\s+/g, ' ');
  if (!nombre) errores.nombre = 'Escribí un nombre.';
  else if (nombre.length > 120) errores.nombre = 'El nombre admite hasta 120 caracteres.';

  const monto = centavosDesdeTexto(campos?.monto);
  if (!Number.isFinite(monto) || monto < 0) {
    errores.monto = 'Ingresá un monto mayor o igual a cero (hasta dos decimales).';
  }

  return { errores, datosFijo: { nombre, monto } };
}

/** Abre el modal de gasto fijo del mes en modo creación o edición. */
export function abrirModalFijo({ modo = 'crear', id = null } = {}) {
  if (!estado) return;

  if (modo === 'editar') {
    const fijo = estado.datos.meses[estado.ui.mes]?.gastosFijos?.find((item) => item.id === id);
    if (!fijo) {
      avisar('El gasto fijo ya no existe.', 'error');
      return;
    }
    estado = {
      ...estado,
      ui: {
        ...estado.ui,
        modal: { tipo: 'fijo', modo: 'editar', id, errores: {} },
        ...SIN_CONFIRMACIONES,
      },
    };
  } else {
    estado = {
      ...estado,
      ui: {
        ...estado.ui,
        modal: { tipo: 'fijo', modo: 'crear', id: null, errores: {} },
        ...SIN_CONFIRMACIONES,
      },
    };
  }

  notificar();
}

/** Cierra el modal de gasto fijo sin guardar. */
export function cerrarModalFijo() {
  if (!estado?.ui.modal || estado.ui.modal.tipo !== 'fijo') return;

  estado = { ...estado, ui: { ...estado.ui, modal: null } };
  notificar();
}

/**
 * Guarda el modal de gasto fijo abierto (alta o edición).
 * @param {{ nombre: string, monto: string }} campos
 * @returns {boolean}
 */
export function guardarFijo(campos) {
  if (!estado?.ui.modal || estado.ui.modal.tipo !== 'fijo') return false;

  const modal = estado.ui.modal;
  const { datos } = estado;
  const clave = estado.ui.mes;
  const existente = modal.modo === 'editar'
    ? datos.meses[clave]?.gastosFijos?.find((item) => item.id === modal.id) ?? null
    : null;

  if (modal.modo === 'editar' && !existente) {
    avisar('El gasto fijo ya no existe.', 'error');
    return false;
  }

  const { errores, datosFijo } = validarFijo(campos);
  if (Object.keys(errores).length > 0) {
    estado = { ...estado, ui: { ...estado.ui, modal: { ...modal, errores } } };
    notificar();
    return false;
  }

  let siguientes;
  if (modal.modo === 'crear') {
    const conMes = conMesCreado(datos, clave);
    const mes = conMes.meses[clave];
    const nuevo = { id: crearId(), ...datosFijo, pagado: false, fechaPago: null };
    siguientes = {
      ...conMes,
      meses: {
        ...conMes.meses,
        [clave]: { ...mes, gastosFijos: [...(mes.gastosFijos ?? []), nuevo] },
      },
    };
  } else {
    const mes = datos.meses[clave];
    const actualizado = { ...existente, ...datosFijo };
    siguientes = {
      ...datos,
      meses: {
        ...datos.meses,
        [clave]: {
          ...mes,
          gastosFijos: (mes.gastosFijos ?? []).map((item) => (
            item.id === actualizado.id ? actualizado : item
          )),
        },
      },
    };
  }

  const guardado = reemplazarDatos(siguientes, { modal: null, ...SIN_CONFIRMACIONES });
  if (!guardado) return false;

  avisar(modal.modo === 'crear' ? 'Gasto fijo agregado.' : 'Gasto fijo actualizado.', 'exito');
  return true;
}

/** Pide confirmación integrada para eliminar un gasto fijo del mes activo. */
export function pedirConfirmarBorradoFijo(id) {
  if (!estado) return;

  const existe = estado.datos.meses[estado.ui.mes]?.gastosFijos?.some((fijo) => fijo.id === id);
  if (!existe) return;

  estado = { ...estado, ui: { ...estado.ui, confirmarBorradoFijo: id } };
  notificar();
}

/** Cancela la confirmación de borrado de un gasto fijo. */
export function cancelarConfirmarBorradoFijo() {
  if (!estado?.ui.confirmarBorradoFijo) return;

  estado = { ...estado, ui: { ...estado.ui, confirmarBorradoFijo: null } };
  notificar();
}

/**
 * Elimina el gasto fijo confirmado y guarda una copia para deshacer.
 * @returns {boolean}
 */
export function confirmarEliminarFijo(id) {
  if (!estado) return false;

  const clave = estado.ui.mes;
  const mes = estado.datos.meses[clave];
  const lista = mes?.gastosFijos ?? [];
  const indice = lista.findIndex((fijo) => fijo.id === id);

  if (indice < 0) {
    avisar('El gasto fijo ya no existe.', 'error');
    return false;
  }

  const fijo = lista[indice];
  const siguientes = {
    ...estado.datos,
    meses: {
      ...estado.datos.meses,
      [clave]: { ...mes, gastosFijos: lista.filter((item) => item.id !== id) },
    },
  };

  if (!reemplazarDatos(siguientes, { confirmarBorradoFijo: null })) return false;

  ultimoBorrado = { clave, coleccion: 'gastosFijos', item: fijo, indice, etiqueta: 'Gasto fijo' };
  avisar(
    'Gasto fijo eliminado.',
    'info',
    { etiqueta: 'Deshacer', accion: 'deshacer-eliminar-fijo' },
    DURACION_AVISO_UNDO,
  );
  return true;
}

/** Marca como pagado o impago un gasto fijo del mes activo. */
export function alternarPagoFijo(id) {
  if (!estado) return false;

  const clave = estado.ui.mes;
  const mes = estado.datos.meses[clave];
  const fijo = mes?.gastosFijos?.find((item) => item.id === id);
  if (!fijo) return false;

  const pagado = !fijo.pagado;
  const actualizado = {
    ...fijo,
    pagado,
    fechaPago: pagado ? (fijo.fechaPago ?? hoyIso()) : null,
  };

  return reemplazarDatos({
    ...estado.datos,
    meses: {
      ...estado.datos.meses,
      [clave]: {
        ...mes,
        gastosFijos: mes.gastosFijos.map((item) => (item.id === id ? actualizado : item)),
      },
    },
  });
}

/** Actualiza la fecha de pago de un gasto fijo ya pagado. */
export function actualizarFechaPagoFijo(id, fechaTexto) {
  if (!estado) return false;

  const clave = estado.ui.mes;
  const mes = estado.datos.meses[clave];
  const fijo = mes?.gastosFijos?.find((item) => item.id === id);
  if (!fijo || !fijo.pagado) return false;

  const fecha = String(fechaTexto ?? '').trim();
  if (!esFechaValida(fecha)) {
    avisar('Elegí una fecha de pago válida.', 'error');
    return false;
  }
  if (fijo.fechaPago === fecha) return false;

  return reemplazarDatos({
    ...estado.datos,
    meses: {
      ...estado.datos.meses,
      [clave]: {
        ...mes,
        gastosFijos: mes.gastosFijos.map((item) => (item.id === id ? { ...item, fechaPago: fecha } : item)),
      },
    },
  });
}

/** Marca como pagado o impago un pendiente de meses anteriores. */
export function alternarPagoPendiente(id) {
  if (!estado) return false;

  const clave = estado.ui.mes;
  const mes = estado.datos.meses[clave];
  const pendiente = mes?.pagosPendientes?.find((item) => item.id === id);
  if (!pendiente) return false;

  const fechaPago = pendiente.fechaPago ? null : hoyIso();

  return reemplazarDatos({
    ...estado.datos,
    meses: {
      ...estado.datos.meses,
      [clave]: {
        ...mes,
        pagosPendientes: mes.pagosPendientes.map((item) => (
          item.id === id ? { ...item, fechaPago } : item
        )),
      },
    },
  });
}

/** Actualiza la fecha de pago de un pendiente ya pagado. */
export function actualizarFechaPagoPendiente(id, fechaTexto) {
  if (!estado) return false;

  const clave = estado.ui.mes;
  const mes = estado.datos.meses[clave];
  const pendiente = mes?.pagosPendientes?.find((item) => item.id === id);
  if (!pendiente || !pendiente.fechaPago) return false;

  const fecha = String(fechaTexto ?? '').trim();
  if (!esFechaValida(fecha)) {
    avisar('Elegí una fecha de pago válida.', 'error');
    return false;
  }
  if (pendiente.fechaPago === fecha) return false;

  return reemplazarDatos({
    ...estado.datos,
    meses: {
      ...estado.datos.meses,
      [clave]: {
        ...mes,
        pagosPendientes: mes.pagosPendientes.map((item) => (
          item.id === id ? { ...item, fechaPago: fecha } : item
        )),
      },
    },
  });
}

/* ------------------------------------------------------------------ */
/* Ajustes: tema, moneda base y monedas                               */
/* ------------------------------------------------------------------ */

/** Cambia el tema de la interfaz y lo persiste. */
export function cambiarTema(tema) {
  if (!estado || !TEMAS.includes(tema)) return false;
  if (estado.datos.ajustes.tema === tema) return false;

  return actualizarDatos((datos) => ({
    ...datos,
    ajustes: { ...datos.ajustes, tema },
  }));
}

function convertirReglaBase(regla, convertirMonto) {
  if (!regla || regla.tipo !== 'fijo') return regla;
  return { ...regla, valor: convertirMonto(regla.valor) };
}

/**
 * Convierte los importes guardados en la moneda base (fijos, pendientes,
 * presupuestos, invertido y reglas fijas) al cambiar de moneda base.
 */
function convertirImportesBase(datos, monedaVieja, monedaNueva) {
  const tasas = datos.ajustes.tasas.rates;
  const convertirMonto = (valor) => convertir(valor, monedaVieja, monedaNueva, tasas);

  const meses = {};
  for (const [clave, mes] of Object.entries(datos.meses)) {
    meses[clave] = {
      ...mes,
      gastosFijos: (mes.gastosFijos ?? []).map((fijo) => ({
        ...fijo,
        monto: convertirMonto(fijo.monto),
      })),
      pagosPendientes: (mes.pagosPendientes ?? []).map((pendiente) => ({
        ...pendiente,
        monto: convertirMonto(pendiente.monto),
      })),
      presupuestos: Object.fromEntries(
        Object.entries(mes.presupuestos ?? {}).map(([categoriaId, monto]) => [
          categoriaId,
          convertirMonto(monto),
        ]),
      ),
      inversion: {
        ...mes.inversion,
        reglaOverride: convertirReglaBase(mes.inversion?.reglaOverride, convertirMonto),
        invertido: convertirMonto(mes.inversion?.invertido ?? 0),
      },
    };
  }

  return {
    ...datos,
    ajustes: {
      ...datos.ajustes,
      monedaBase: monedaNueva,
      monedas: datos.ajustes.monedas.map((moneda) => (
        moneda.codigo === monedaNueva ? { ...moneda, activa: true } : moneda
      )),
      plantillaFijos: (datos.ajustes.plantillaFijos ?? []).map((plantilla) => ({
        ...plantilla,
        monto: convertirMonto(plantilla.monto),
      })),
      presupuestosBase: Object.fromEntries(
        Object.entries(datos.ajustes.presupuestosBase ?? {}).map(([categoriaId, monto]) => [
          categoriaId,
          convertirMonto(monto),
        ]),
      ),
      reglaInversion: convertirReglaBase(datos.ajustes.reglaInversion, convertirMonto),
    },
    meses,
  };
}

/**
 * Cambia la moneda base. Los movimientos se recalculan con sus tasas guardadas
 * y los importes cargados en moneda base se convierten con las tasas vigentes.
 */
export function cambiarMonedaBase(codigo) {
  if (!estado) return false;

  const codigoLimpio = String(codigo ?? '').toUpperCase();
  const { ajustes } = estado.datos;
  const moneda = ajustes.monedas.find((item) => item.codigo === codigoLimpio);
  if (!moneda) {
    avisar('Elegí una moneda disponible.', 'error');
    return false;
  }
  if (codigoLimpio === ajustes.monedaBase) return false;

  const tasas = ajustes.tasas.rates;
  const tasaVieja = tasas[ajustes.monedaBase];
  const tasaNueva = tasas[codigoLimpio];
  if (
    !Number.isFinite(tasaVieja) || tasaVieja <= 0
    || !Number.isFinite(tasaNueva) || tasaNueva <= 0
  ) {
    avisar('Faltan cotizaciones para cambiar la moneda base.', 'error');
    return false;
  }

  const siguientes = convertirImportesBase(estado.datos, ajustes.monedaBase, codigoLimpio);
  const guardado = reemplazarDatos(siguientes);
  if (guardado) avisar(`Moneda base cambiada a ${codigoLimpio}.`, 'exito');
  return guardado;
}

/** Activa o desactiva una moneda sin borrar historial. La base no se desactiva. */
export function alternarMoneda(codigo) {
  if (!estado) return false;

  const codigoLimpio = String(codigo ?? '').toUpperCase();
  const { ajustes } = estado.datos;
  if (codigoLimpio === ajustes.monedaBase) return false;
  const moneda = ajustes.monedas.find((item) => item.codigo === codigoLimpio);
  if (!moneda) return false;

  const activa = !moneda.activa;
  const guardado = actualizarDatos((datos) => ({
    ...datos,
    ajustes: {
      ...datos.ajustes,
      monedas: datos.ajustes.monedas.map((item) => (
        item.codigo === codigoLimpio ? { ...item, activa } : item
      )),
    },
  }));
  if (guardado) avisar(activa ? `Moneda ${codigoLimpio} activada.` : `Moneda ${codigoLimpio} desactivada.`, 'exito');
  return guardado;
}

/** Agrega una moneda de la lista curada ISO. */
export function agregarMoneda(codigo) {
  if (!estado) return false;

  const codigoLimpio = String(codigo ?? '').toUpperCase();
  if (!MONEDAS_CURADAS.some((moneda) => moneda.codigo === codigoLimpio)) {
    avisar('Elegí una moneda de la lista.', 'error');
    return false;
  }
  if (estado.datos.ajustes.monedas.some((moneda) => moneda.codigo === codigoLimpio)) return false;

  const guardado = actualizarDatos((datos) => ({
    ...datos,
    ajustes: {
      ...datos.ajustes,
      monedas: [...datos.ajustes.monedas, { codigo: codigoLimpio, activa: true }],
    },
  }));
  if (guardado) avisar(`Moneda ${codigoLimpio} agregada.`, 'exito');
  return guardado;
}

/* ------------------------------------------------------------------ */
/* Ajustes: categorías                                                */
/* ------------------------------------------------------------------ */

function nombreCategoriaLimpio(texto) {
  return String(texto ?? '').trim().replace(/\s+/g, ' ');
}

function categoriaConMovimientos(datos, categoriaId) {
  return Object.values(datos.meses).some((mes) => (
    (mes?.gastos ?? []).some((gasto) => gasto.categoriaId === categoriaId)
  ));
}

/**
 * Crea una categoría nueva. Aparece en todos los meses con presupuesto 0.
 * @returns {boolean}
 */
export function crearCategoria(nombre, color) {
  if (!estado) return false;

  const limpio = nombreCategoriaLimpio(nombre);
  if (!limpio) {
    avisar('Escribí un nombre para la categoría.', 'error');
    return false;
  }
  if (limpio.length > 60) {
    avisar('El nombre admite hasta 60 caracteres.', 'error');
    return false;
  }

  const { datos } = estado;
  const { ajustes } = datos;
  if (ajustes.categorias.some((categoria) => categoria.nombre.toLowerCase() === limpio.toLowerCase())) {
    avisar('Ya existe una categoría con ese nombre.', 'error');
    return false;
  }

  const colorFinal = PATRON_COLOR.test(String(color ?? '')) ? color : COLOR_CATEGORIA_DEFAULT;
  const id = `cat_${crearId()}`;
  const orden = ajustes.categorias.reduce((maximo, categoria) => Math.max(maximo, categoria.orden), -1) + 1;

  const meses = {};
  for (const [clave, mes] of Object.entries(datos.meses)) {
    meses[clave] = {
      ...mes,
      presupuestos: { ...(mes.presupuestos ?? {}), [id]: 0 },
    };
  }

  const guardado = reemplazarDatos({
    ...datos,
    ajustes: {
      ...ajustes,
      categorias: [...ajustes.categorias, { id, nombre: limpio, color: colorFinal, orden, archivada: false }],
      presupuestosBase: { ...(ajustes.presupuestosBase ?? {}), [id]: 0 },
    },
    meses,
  });
  if (guardado) avisar('Categoría creada.', 'exito');
  return guardado;
}

/** Renombra una categoría existente. */
export function renombrarCategoria(id, nombre) {
  if (!estado) return false;

  const limpio = nombreCategoriaLimpio(nombre);
  const { ajustes } = estado.datos;
  const categoria = ajustes.categorias.find((item) => item.id === id);
  if (!categoria) return false;

  if (!limpio) {
    avisar('El nombre de la categoría no puede quedar vacío.', 'error');
    return false;
  }
  if (limpio.length > 60) {
    avisar('El nombre admite hasta 60 caracteres.', 'error');
    return false;
  }
  if (limpio === categoria.nombre) return false;
  if (ajustes.categorias.some((item) => item.id !== id && item.nombre.toLowerCase() === limpio.toLowerCase())) {
    avisar('Ya existe una categoría con ese nombre.', 'error');
    return false;
  }

  return actualizarDatos((datos) => ({
    ...datos,
    ajustes: {
      ...datos.ajustes,
      categorias: datos.ajustes.categorias.map((item) => (
        item.id === id ? { ...item, nombre: limpio } : item
      )),
    },
  }));
}

/** Cambia el color de una categoría. */
export function actualizarColorCategoria(id, color) {
  if (!estado || !PATRON_COLOR.test(String(color ?? ''))) return false;

  const categoria = estado.datos.ajustes.categorias.find((item) => item.id === id);
  if (!categoria || categoria.color === color) return false;

  return actualizarDatos((datos) => ({
    ...datos,
    ajustes: {
      ...datos.ajustes,
      categorias: datos.ajustes.categorias.map((item) => (
        item.id === id ? { ...item, color } : item
      )),
    },
  }));
}

/** Reordena una categoría una posición arriba o abajo. */
export function moverCategoria(id, direccion) {
  if (!estado) return false;

  const paso = direccion === 'subir' || direccion === -1
    ? -1
    : direccion === 'bajar' || direccion === 1
      ? 1
      : 0;
  if (!paso) return false;

  const ordenadas = [...estado.datos.ajustes.categorias].sort((a, b) => a.orden - b.orden);
  const indice = ordenadas.findIndex((categoria) => categoria.id === id);
  const destino = indice + paso;
  if (indice < 0 || destino < 0 || destino >= ordenadas.length) return false;

  [ordenadas[indice], ordenadas[destino]] = [ordenadas[destino], ordenadas[indice]];
  const categorias = ordenadas.map((categoria, posicion) => ({ ...categoria, orden: posicion }));

  return actualizarDatos((datos) => ({
    ...datos,
    ajustes: { ...datos.ajustes, categorias },
  }));
}

/** Archiva o reactiva una categoría. Tiene que quedar al menos una activa. */
export function alternarArchivadaCategoria(id) {
  if (!estado) return false;

  const { ajustes } = estado.datos;
  const categoria = ajustes.categorias.find((item) => item.id === id);
  if (!categoria) return false;

  const archivada = !categoria.archivada;
  if (archivada) {
    const activas = ajustes.categorias.filter((item) => !item.archivada);
    if (activas.length <= 1 && activas.some((item) => item.id === id)) {
      avisar('Tiene que quedar al menos una categoría activa.', 'error');
      return false;
    }
  }

  const guardado = actualizarDatos((datos) => ({
    ...datos,
    ajustes: {
      ...datos.ajustes,
      categorias: datos.ajustes.categorias.map((item) => (
        item.id === id ? { ...item, archivada } : item
      )),
    },
  }));
  if (guardado) avisar(archivada ? 'Categoría archivada.' : 'Categoría reactivada.', 'exito');
  return guardado;
}

/** Pide confirmación integrada para eliminar una categoría sin movimientos. */
export function pedirConfirmarBorradoCategoria(id) {
  if (!estado) return;

  const existe = estado.datos.ajustes.categorias.some((categoria) => categoria.id === id);
  if (!existe) return;

  estado = { ...estado, ui: { ...estado.ui, confirmarBorradoCategoria: id } };
  notificar();
}

/** Cancela la confirmación de borrado de una categoría. */
export function cancelarConfirmarBorradoCategoria() {
  if (!estado?.ui.confirmarBorradoCategoria) return;

  estado = { ...estado, ui: { ...estado.ui, confirmarBorradoCategoria: null } };
  notificar();
}

/**
 * Elimina una categoría solo si no tiene movimientos asociados.
 * @returns {boolean}
 */
export function confirmarEliminarCategoria(id) {
  if (!estado) return false;

  const { datos } = estado;
  const { ajustes } = datos;
  const indice = ajustes.categorias.findIndex((categoria) => categoria.id === id);

  if (indice < 0) {
    avisar('La categoría ya no existe.', 'error');
    return false;
  }
  if (categoriaConMovimientos(datos, id)) {
    avisar('No se puede eliminar una categoría con movimientos. Archivala en su lugar.', 'error');
    return false;
  }
  if (ajustes.categorias.length <= 1) {
    avisar('Tiene que quedar al menos una categoría.', 'error');
    return false;
  }

  const presupuestosBase = { ...(ajustes.presupuestosBase ?? {}) };
  delete presupuestosBase[id];

  const meses = {};
  for (const [clave, mes] of Object.entries(datos.meses)) {
    const presupuestos = { ...(mes.presupuestos ?? {}) };
    delete presupuestos[id];
    meses[clave] = { ...mes, presupuestos };
  }

  const guardado = reemplazarDatos(
    {
      ...datos,
      ajustes: {
        ...ajustes,
        categorias: ajustes.categorias.filter((categoria) => categoria.id !== id),
        presupuestosBase,
      },
      meses,
    },
    { confirmarBorradoCategoria: null },
  );
  if (guardado) avisar('Categoría eliminada.', 'exito');
  return guardado;
}

/* ------------------------------------------------------------------ */
/* Ajustes: plantillas de ingresos y gastos fijos                     */
/* ------------------------------------------------------------------ */

/** Abre el modal de plantilla de ingreso o de gasto fijo. */
export function abrirModalPlantilla({ tipo = 'ingreso', modo = 'crear', id = null } = {}) {
  if (!estado) return;

  const esIngreso = tipo !== 'fijo';
  const tipoModal = esIngreso ? 'plantilla-ingreso' : 'plantilla-fijo';

  if (modo === 'editar') {
    const lista = esIngreso
      ? estado.datos.ajustes.plantillaIngresos ?? []
      : estado.datos.ajustes.plantillaFijos ?? [];
    if (!lista.some((item) => item.id === id)) {
      avisar('El ítem de plantilla ya no existe.', 'error');
      return;
    }
    estado = {
      ...estado,
      ui: {
        ...estado.ui,
        modal: { tipo: tipoModal, modo: 'editar', id, errores: {} },
        ...SIN_CONFIRMACIONES,
      },
    };
  } else {
    estado = {
      ...estado,
      ui: {
        ...estado.ui,
        modal: { tipo: tipoModal, modo: 'crear', id: null, errores: {} },
        ...SIN_CONFIRMACIONES,
      },
    };
  }

  notificar();
}

/** Cierra el modal de plantilla sin guardar. */
export function cerrarModalPlantilla() {
  const tipo = estado?.ui.modal?.tipo;
  if (tipo !== 'plantilla-ingreso' && tipo !== 'plantilla-fijo') return;

  estado = { ...estado, ui: { ...estado.ui, modal: null } };
  notificar();
}

function validarPlantillaIngreso(campos, ajustes, existente) {
  const errores = {};
  const nombre = String(campos?.nombre ?? '').trim().replace(/\s+/g, ' ');
  if (!nombre) errores.nombre = 'Escribí un nombre.';
  else if (nombre.length > 120) errores.nombre = 'El nombre admite hasta 120 caracteres.';

  const monto = centavosDesdeTexto(campos?.monto);
  if (!Number.isFinite(monto) || monto < 0) {
    errores.monto = 'Ingresá un monto mayor o igual a cero (hasta dos decimales).';
  }

  const moneda = String(campos?.moneda ?? '').toUpperCase();
  const permitida = ajustes.monedas.some((item) => item.activa && item.codigo === moneda)
    || (existente && existente.moneda === moneda);
  if (!permitida) errores.moneda = 'Elegí una moneda activa.';

  return { errores, datosPlantilla: { nombre, monto, moneda } };
}

function validarPlantillaFijo(campos) {
  const errores = {};
  const nombre = String(campos?.nombre ?? '').trim().replace(/\s+/g, ' ');
  if (!nombre) errores.nombre = 'Escribí un nombre.';
  else if (nombre.length > 120) errores.nombre = 'El nombre admite hasta 120 caracteres.';

  const monto = centavosDesdeTexto(campos?.monto);
  if (!Number.isFinite(monto) || monto < 0) {
    errores.monto = 'Ingresá un monto mayor o igual a cero (hasta dos decimales).';
  }

  return { errores, datosPlantilla: { nombre, monto } };
}

/**
 * Guarda el modal de plantilla de ingreso recurrente.
 * @param {{ nombre: string, monto: string, moneda: string }} campos
 */
export function guardarPlantillaIngreso(campos) {
  if (!estado?.ui.modal || estado.ui.modal.tipo !== 'plantilla-ingreso') return false;

  const modal = estado.ui.modal;
  const { datos } = estado;
  const { ajustes } = datos;
  const lista = ajustes.plantillaIngresos ?? [];
  const existente = modal.modo === 'editar'
    ? lista.find((item) => item.id === modal.id) ?? null
    : null;

  if (modal.modo === 'editar' && !existente) {
    avisar('El ítem de plantilla ya no existe.', 'error');
    return false;
  }

  const { errores, datosPlantilla } = validarPlantillaIngreso(campos, ajustes, existente);
  if (Object.keys(errores).length > 0) {
    estado = { ...estado, ui: { ...estado.ui, modal: { ...modal, errores } } };
    notificar();
    return false;
  }

  const siguienteLista = modal.modo === 'crear'
    ? [...lista, { id: crearId(), ...datosPlantilla }]
    : lista.map((item) => (item.id === existente.id ? { ...existente, ...datosPlantilla } : item));

  const guardado = reemplazarDatos(
    { ...datos, ajustes: { ...ajustes, plantillaIngresos: siguienteLista } },
    { modal: null, ...SIN_CONFIRMACIONES },
  );
  if (guardado) {
    avisar(
      modal.modo === 'crear'
        ? 'Ingreso agregado a la plantilla.'
        : 'Ingreso de plantilla actualizado.',
      'exito',
    );
  }
  return guardado;
}

/**
 * Guarda el modal de plantilla de gasto fijo.
 * @param {{ nombre: string, monto: string }} campos
 */
export function guardarPlantillaFijo(campos) {
  if (!estado?.ui.modal || estado.ui.modal.tipo !== 'plantilla-fijo') return false;

  const modal = estado.ui.modal;
  const { datos } = estado;
  const { ajustes } = datos;
  const lista = ajustes.plantillaFijos ?? [];
  const existente = modal.modo === 'editar'
    ? lista.find((item) => item.id === modal.id) ?? null
    : null;

  if (modal.modo === 'editar' && !existente) {
    avisar('El ítem de plantilla ya no existe.', 'error');
    return false;
  }

  const { errores, datosPlantilla } = validarPlantillaFijo(campos);
  if (Object.keys(errores).length > 0) {
    estado = { ...estado, ui: { ...estado.ui, modal: { ...modal, errores } } };
    notificar();
    return false;
  }

  const siguienteLista = modal.modo === 'crear'
    ? [...lista, { id: crearId(), ...datosPlantilla }]
    : lista.map((item) => (item.id === existente.id ? { ...existente, ...datosPlantilla } : item));

  const guardado = reemplazarDatos(
    { ...datos, ajustes: { ...ajustes, plantillaFijos: siguienteLista } },
    { modal: null, ...SIN_CONFIRMACIONES },
  );
  if (guardado) {
    avisar(
      modal.modo === 'crear'
        ? 'Gasto fijo agregado a la plantilla.'
        : 'Gasto fijo de plantilla actualizado.',
      'exito',
    );
  }
  return guardado;
}

/** Pide confirmación integrada para eliminar un ítem de plantilla. */
export function pedirConfirmarBorradoPlantilla(tipo, id) {
  if (!estado) return;

  const tipoLimpio = tipo === 'fijo' ? 'fijo' : 'ingreso';
  const lista = tipoLimpio === 'ingreso'
    ? estado.datos.ajustes.plantillaIngresos ?? []
    : estado.datos.ajustes.plantillaFijos ?? [];
  if (!lista.some((item) => item.id === id)) return;

  estado = { ...estado, ui: { ...estado.ui, confirmarBorradoPlantilla: { tipo: tipoLimpio, id } } };
  notificar();
}

/** Cancela la confirmación de borrado de un ítem de plantilla. */
export function cancelarConfirmarBorradoPlantilla() {
  if (!estado?.ui.confirmarBorradoPlantilla) return;

  estado = { ...estado, ui: { ...estado.ui, confirmarBorradoPlantilla: null } };
  notificar();
}

/**
 * Elimina un ítem de plantilla. No afecta meses ya creados.
 * @returns {boolean}
 */
export function confirmarEliminarPlantilla(tipo, id) {
  if (!estado) return false;

  const { datos } = estado;
  const { ajustes } = datos;
  const esIngreso = tipo !== 'fijo';
  const claveLista = esIngreso ? 'plantillaIngresos' : 'plantillaFijos';
  const lista = ajustes[claveLista] ?? [];

  if (!lista.some((item) => item.id === id)) {
    avisar('El ítem de plantilla ya no existe.', 'error');
    return false;
  }

  const guardado = reemplazarDatos(
    {
      ...datos,
      ajustes: { ...ajustes, [claveLista]: lista.filter((item) => item.id !== id) },
    },
    { confirmarBorradoPlantilla: null },
  );
  if (guardado) avisar('Ítem de plantilla eliminado.', 'exito');
  return guardado;
}

/* ------------------------------------------------------------------ */
/* Ajustes: presupuestos base                                         */
/* ------------------------------------------------------------------ */

/**
 * Actualiza el presupuesto base de una categoría para meses nuevos.
 * No modifica meses ya creados.
 */
export function actualizarPresupuestoBase(categoriaId, valorTexto) {
  if (!estado) return false;

  const { ajustes } = estado.datos;
  if (!ajustes.categorias.some((categoria) => categoria.id === categoriaId)) return false;

  const centavos = centavosDesdeTexto(valorTexto);
  if (!Number.isFinite(centavos) || centavos < 0) {
    avisar('El presupuesto base tiene que ser un monto mayor o igual a cero.', 'error');
    return false;
  }
  if ((ajustes.presupuestosBase?.[categoriaId] ?? 0) === centavos) return false;

  return actualizarDatos((datos) => ({
    ...datos,
    ajustes: {
      ...datos.ajustes,
      presupuestosBase: { ...(datos.ajustes.presupuestosBase ?? {}), [categoriaId]: centavos },
    },
  }));
}

/* ------------------------------------------------------------------ */
/* Ajustes: cotizaciones                                              */
/* ------------------------------------------------------------------ */

/**
 * Consulta las cotizaciones y actualiza la última foto de tasas.
 * Nunca bloquea el guardado: si falla, conserva las tasas previas.
 * @param {{ manual?: boolean }} opciones
 * @returns {Promise<boolean>}
 */
export async function actualizarCotizaciones({ manual = true } = {}) {
  if (!estado || estado.ui.cotizaciones?.cargando) return false;

  estado = {
    ...estado,
    ui: { ...estado.ui, cotizaciones: { cargando: true, error: null } },
  };
  notificar();

  try {
    const { rates } = await obtenerCotizacionesUSD();
    if (!estado) return false;

    const tasasPrevias = estado.datos.ajustes.tasas?.rates ?? {};
    const ratesFusionadas = { ...tasasPrevias, ...rates, [MONEDA_TASAS]: 1 };
    const siguientes = {
      ...estado.datos,
      ajustes: {
        ...estado.datos.ajustes,
        tasas: {
          base: MONEDA_TASAS,
          rates: ratesFusionadas,
          actualizado: new Date().toISOString(),
        },
      },
    };

    if (!guardarEstado(siguientes)) {
      throw new Error('No se pudieron guardar las cotizaciones en este navegador.');
    }

    falloApiAvisado = false;
    estado = {
      ...estado,
      datos: siguientes,
      ui: { ...estado.ui, cotizaciones: { cargando: false, error: null } },
    };
    notificar();
    if (manual) avisar('Cotizaciones actualizadas.', 'exito');
    return true;
  } catch (error) {
    if (!estado) return false;

    const mensaje = 'No se pudieron actualizar las cotizaciones. Se usan las últimas tasas guardadas.';
    estado = {
      ...estado,
      ui: { ...estado.ui, cotizaciones: { cargando: false, error: mensaje } },
    };
    notificar();
    if (manual || !falloApiAvisado) {
      falloApiAvisado = true;
      avisar(mensaje, 'error');
    }
    return false;
  }
}

function cotizacionesEstanVencidas(ajustes) {
  const actualizado = ajustes.tasas?.actualizado;
  if (!actualizado) return true;
  const momento = Date.parse(actualizado);
  if (!Number.isFinite(momento)) return true;
  return Date.now() - momento >= INTERVALO_COTIZACIONES_MS;
}

/**
 * Programa el refresco de cotizaciones cada 5 minutos.
 * Se llama desde main.js al arrancar la app en el navegador.
 */
export function iniciarCotizacionesAutomaticas() {
  if (temporizadorCotizaciones) {
    clearTimeout(temporizadorCotizaciones);
    temporizadorCotizaciones = null;
  }
  if (intervaloCotizaciones) {
    clearInterval(intervaloCotizaciones);
    intervaloCotizaciones = null;
  }

  if (estado && cotizacionesEstanVencidas(estado.datos.ajustes)) {
    actualizarCotizaciones({ manual: false });
  }

  intervaloCotizaciones = setInterval(() => {
    actualizarCotizaciones({ manual: false });
  }, INTERVALO_COTIZACIONES_MS);
}

/* ------------------------------------------------------------------ */
/* Ajustes: datos, backup, exportación y reinicio                     */
/* ------------------------------------------------------------------ */

function nombreArchivo(prefijo, extension) {
  return `${prefijo}-${hoyIso()}.${extension}`;
}

/** Descarga un backup JSON completo del estado. */
export function exportarBackupJson() {
  if (!estado) return false;

  const contenido = generarBackupJson(estado.datos);
  const ok = descargarArchivo(
    contenido,
    nombreArchivo('dollivera-backup', 'json'),
    'application/json;charset=utf-8',
  );
  if (ok) avisar('Backup JSON descargado.', 'exito');
  else avisar('No se pudo descargar el backup JSON.', 'error');
  return ok;
}

/** Descarga los gastos variables de todos los meses como CSV. */
export function exportarCsvGastos() {
  if (!estado) return false;

  const contenido = generarCsvGastos(estado.datos);
  const ok = descargarArchivo(
    contenido,
    nombreArchivo('dollivera-gastos', 'csv'),
    'text/csv;charset=utf-8',
  );
  if (ok) avisar('CSV de gastos descargado.', 'exito');
  else avisar('No se pudo descargar el CSV de gastos.', 'error');
  return ok;
}

/**
 * Restaura un backup JSON completo generado por la app.
 * Valida, migra y normaliza antes de reemplazar los datos actuales.
 * @param {string} texto Contenido crudo del archivo JSON.
 * @returns {boolean} `true` si se restauró y guardó.
 */
export function importarBackupJson(texto) {
  if (!estado) return false;

  let parseado;
  try {
    const limpio = String(texto ?? '').replace(/^\uFEFF/, '').trim();
    if (!limpio) throw new Error('Archivo vacío.');
    parseado = JSON.parse(limpio);
  } catch {
    avisar('El archivo no es un backup JSON válido de dollivera.', 'error');
    return false;
  }

  const esObjeto = (valor) => Boolean(valor)
    && typeof valor === 'object'
    && !Array.isArray(valor);

  if (
    !esObjeto(parseado)
    || !Number.isInteger(parseado.version)
    || parseado.version < 1
    || !esObjeto(parseado.ajustes)
    || !esObjeto(parseado.meses)
  ) {
    avisar('El archivo no tiene la estructura de un backup de dollivera.', 'error');
    return false;
  }

  if (parseado.version > VERSION_ESQUEMA) {
    avisar('El backup es de una versión más nueva de la app y no se puede restaurar acá.', 'error');
    return false;
  }

  let datos;
  try {
    datos = normalizarEstado(migrar(parseado));
  } catch {
    avisar('El backup está dañado y no se pudo restaurar.', 'error');
    return false;
  }

  const claves = Object.keys(datos.meses).filter(esClaveMesValida).sort();
  const mesActualUi = estado.ui.mes;
  const mes = claves.includes(mesActualUi)
    ? mesActualUi
    : (claves[claves.length - 1] ?? mesActual());

  const guardado = reemplazarDatos(datos, {
    mes,
    modal: null,
    ...SIN_CONFIRMACIONES,
    filtrosGastos: { ...FILTROS_GASTOS_INICIALES },
    anioHistorial: null,
    cotizaciones: { cargando: false, error: null },
  });
  if (!guardado) return false;

  ultimoBorrado = null;
  falloApiAvisado = false;
  avisar('Backup restaurado.', 'exito');
  return true;
}

/** Abre el modal de confirmación fuerte para eliminar el mes activo. */
export function abrirModalEliminarMes() {
  if (!estado) return;

  const clave = estado.ui.mes;
  if (!estado.datos.meses[clave]) {
    avisar('No hay ningún mes registrado en la fecha seleccionada.', 'error');
    return;
  }

  estado = {
    ...estado,
    ui: {
      ...estado.ui,
      modal: { tipo: 'eliminar-mes', error: '' },
      ...SIN_CONFIRMACIONES,
    },
  };
  notificar();
}

/** Cierra el modal de eliminar mes sin cambios. */
export function cerrarModalEliminarMes() {
  if (estado?.ui.modal?.tipo !== 'eliminar-mes') return;

  estado = { ...estado, ui: { ...estado.ui, modal: null } };
  notificar();
}

/**
 * Confirma la eliminación del mes activo exigiendo escribir ELIMINAR.
 * @param {string} texto Confirmación escrita por la persona.
 * @returns {boolean}
 */
export function confirmarEliminarMes(texto) {
  if (!estado || estado.ui.modal?.tipo !== 'eliminar-mes') return false;

  const modal = estado.ui.modal;
  const clave = estado.ui.mes;

  if (!estado.datos.meses[clave]) {
    estado = {
      ...estado,
      ui: { ...estado.ui, modal: null },
    };
    notificar();
    avisar('Ese mes ya no existe.', 'error');
    return false;
  }

  if (String(texto ?? '').trim() !== 'ELIMINAR') {
    estado = {
      ...estado,
      ui: {
        ...estado.ui,
        modal: { ...modal, error: 'Escribí ELIMINAR (en mayúsculas) para confirmar.' },
      },
    };
    notificar();
    return false;
  }

  const meses = { ...estado.datos.meses };
  delete meses[clave];
  const siguientes = { ...estado.datos, meses };

  if (!reemplazarDatos(siguientes, { modal: null, ...SIN_CONFIRMACIONES })) return false;

  if (ultimoBorrado?.clave === clave) ultimoBorrado = null;
  avisar('Mes eliminado.', 'exito');
  return true;
}

/** Abre el modal de confirmación fuerte para borrar todo. */
export function abrirModalBorrarTodo() {
  if (!estado) return;

  estado = {
    ...estado,
    ui: {
      ...estado.ui,
      modal: { tipo: 'borrar-todo', error: '' },
      ...SIN_CONFIRMACIONES,
    },
  };
  notificar();
}

/** Cierra el modal de borrar todo sin cambios. */
export function cerrarModalBorrarTodo() {
  if (estado?.ui.modal?.tipo !== 'borrar-todo') return;

  estado = { ...estado, ui: { ...estado.ui, modal: null } };
  notificar();
}

/**
 * Confirma el reinicio total: exige escribir BORRAR y descarga un backup antes.
 * @param {string} texto Confirmación escrita por la persona.
 * @returns {boolean}
 */
export function confirmarBorrarTodo(texto) {
  if (!estado || estado.ui.modal?.tipo !== 'borrar-todo') return false;

  const modal = estado.ui.modal;
  if (String(texto ?? '').trim() !== 'BORRAR') {
    estado = {
      ...estado,
      ui: { ...estado.ui, modal: { ...modal, error: 'Escribí BORRAR (en mayúsculas) para confirmar.' } },
    };
    notificar();
    return false;
  }

  const backupOk = descargarArchivo(
    generarBackupJson(estado.datos),
    nombreArchivo('dollivera-backup-antes-de-borrar', 'json'),
    'application/json;charset=utf-8',
  );
  if (!backupOk) {
    estado = {
      ...estado,
      ui: {
        ...estado.ui,
        modal: {
          ...modal,
          error: 'No se pudo descargar el backup; no se borraron los datos.',
        },
      },
    };
    notificar();
    return false;
  }

  const inicial = crearEstadoInicial();
  if (!borrarEstado() || !guardarEstado(inicial)) {
    estado = {
      ...estado,
      ui: {
        ...estado.ui,
        modal: { ...modal, error: 'No se pudo reiniciar el almacenamiento de este navegador.' },
      },
    };
    notificar();
    return false;
  }

  ultimoBorrado = null;
  falloApiAvisado = false;
  estado = {
    datos: inicial,
    ui: {
      ...estado.ui,
      vista: VISTA_INICIAL,
      mes: mesActual(),
      modal: null,
      ...SIN_CONFIRMACIONES,
      filtrosGastos: { ...FILTROS_GASTOS_INICIALES },
      anioHistorial: null,
      cotizaciones: { cargando: false, error: null },
    },
  };
  notificar();
  avisar('Datos borrados. La app volvió a los valores por defecto.', 'exito');
  return true;
}
