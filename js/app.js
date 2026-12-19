/**
 * Coordinador de la app: único dueño del estado y de las acciones.
 * Flujo: acción → (cálculos + storage) → estado → notifica → render.
 */

import { MONEDA_TASAS, VISTAS, VISTA_INICIAL } from './config.js';
import {
  filasPresupuesto,
  totalDiferencia,
  totalGastado,
  totalPresupuesto,
} from './calculos/agregados.js';
import {
  ORDENES_GASTOS,
  filtrarGastos,
  ordenarGastos,
  totalGastosEnBase,
} from './calculos/gastos.js';
import { indicadoresMes, montoEnBase } from './calculos/totales.js';
import { cargarEstado, guardarEstado } from './storage/almacen.js';
import { crearMes } from './storage/esquema.js';
import { claveMesDeFecha, esClaveMesValida, esFechaValida, mesActual } from './util/fechas.js';
import { crearId } from './util/id.js';
import { centavosDesdeTexto, tasaDesdeTexto } from './util/montos.js';

const DURACION_AVISO = 4500;
const DURACION_AVISO_UNDO = 8000;

const FILTROS_GASTOS_INICIALES = {
  categoriaId: '',
  moneda: '',
  texto: '',
  orden: 'fecha-desc',
};

/** @type {object|null} */
let estado = null;
const suscriptores = new Set();
let secuenciaAvisos = 0;
let temporizadorAviso = null;
/** @type {{ clave: string, gasto: object, indice: number }|null} */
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
  const conMontoBase = (lista) => lista.map((gasto) => ({
    ...gasto,
    montoBase: montoEnBase(gasto, ajustes),
  }));

  return {
    mes: {
      existe: Boolean(mes),
      indicadores: indicadoresMes(mes, ajustes),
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
      confirmarBorrado: null,
      filtrosGastos: { ...FILTROS_GASTOS_INICIALES },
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

  if (!guardarEstado(siguientes)) {
    avisar('No se pudieron guardar los cambios en este navegador.', 'error');
    return false;
  }

  estado = {
    ...estado,
    datos: siguientes,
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
    ui: { ...estado.ui, vista, modal: null, confirmarBorrado: null },
  };
  notificar();
}

/** Cambia el mes compartido por las vistas que lo usan. */
export function cambiarMes(clave) {
  if (!estado || !esClaveMesValida(clave) || estado.ui.mes === clave) return;

  estado = {
    ...estado,
    ui: { ...estado.ui, mes: clave, modal: null, confirmarBorrado: null },
  };
  notificar();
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
        confirmarBorrado: null,
      },
    };
  } else {
    estado = {
      ...estado,
      ui: {
        ...estado.ui,
        modal: { tipo: 'gasto', modo: 'crear', id: null, errores: {} },
        confirmarBorrado: null,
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
 * Valida y normaliza los campos del formulario de gasto.
 * @param {object} campos Valores crudos del formulario.
 * @param {object} ajustes Ajustes vigentes.
 * @param {object|null} existente Gasto en edición, si lo hay.
 */
function validarGasto(campos, ajustes, existente) {
  const errores = {};

  const fecha = String(campos?.fecha ?? '').trim();
  if (!esFechaValida(fecha)) errores.fecha = 'Elegí una fecha válida.';

  const descripcion = String(campos?.descripcion ?? '').trim().replace(/\s+/g, ' ');
  if (!descripcion) errores.descripcion = 'Escribí una descripción.';
  else if (descripcion.length > 120) errores.descripcion = 'La descripción admite hasta 120 caracteres.';

  const monto = centavosDesdeTexto(campos?.monto);
  if (!Number.isFinite(monto) || monto <= 0) {
    errores.monto = 'Ingresá un monto mayor a cero (hasta dos decimales).';
  }

  const moneda = String(campos?.moneda ?? '').toUpperCase();
  const monedaHabilitada = ajustes.monedas.some((item) => item.activa && item.codigo === moneda)
    || (existente && existente.moneda === moneda);
  if (!monedaHabilitada) errores.moneda = 'Elegí una moneda activa.';

  const categoriaId = String(campos?.categoriaId ?? '');
  const categoria = ajustes.categorias.find((item) => item.id === categoriaId);
  const categoriaPermitida = Boolean(categoria)
    && (!categoria.archivada || (existente && existente.categoriaId === categoriaId));
  if (!categoriaPermitida) errores.categoriaId = 'Elegí una categoría activa.';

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

  return {
    errores,
    datosGasto: { fecha, descripcion, monto, moneda, tasas, categoriaId },
  };
}

/** Crea un mes vacío a partir de las plantillas si todavía no existe. */
function conMesCreado(datos, clave) {
  if (datos.meses[clave]) return datos;

  return {
    ...datos,
    meses: {
      ...datos.meses,
      [clave]: crearMes(clave, datos.ajustes),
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
    confirmarBorrado: null,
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

  ultimoBorrado = { clave, gasto, indice };
  avisar(
    'Gasto eliminado.',
    'info',
    { etiqueta: 'Deshacer', accion: 'deshacer-eliminar-gasto' },
    DURACION_AVISO_UNDO,
  );
  return true;
}

/** Restaura el último gasto eliminado en su mes y posición originales. */
export function deshacerEliminarGasto() {
  if (!estado) return;

  if (!ultimoBorrado) {
    descartarAviso();
    return;
  }

  const { clave, gasto, indice } = ultimoBorrado;
  const mes = estado.datos.meses[clave];

  if (!mes) {
    ultimoBorrado = null;
    avisar('No se pudo deshacer: el mes ya no existe.', 'error');
    return;
  }

  if (mes.gastos.some((item) => item.id === gasto.id)) {
    ultimoBorrado = null;
    descartarAviso();
    return;
  }

  const gastos = [...mes.gastos];
  gastos.splice(Math.min(Math.max(0, indice), gastos.length), 0, gasto);

  const siguientes = {
    ...estado.datos,
    meses: { ...estado.datos.meses, [clave]: { ...mes, gastos } },
  };

  ultimoBorrado = null;
  if (reemplazarDatos(siguientes)) avisar('Gasto restaurado.', 'exito');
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
