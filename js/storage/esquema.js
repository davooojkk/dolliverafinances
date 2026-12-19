/**
 * Esquema del estado persistido: forma inicial, creación de meses y normalización.
 * Este módulo no toca storage ni DOM: recibe y devuelve datos.
 */

import {
  CATEGORIAS_INICIALES,
  MONEDA_BASE_DEFAULT,
  MONEDA_TASAS,
  MONEDAS_INICIALES,
  REGLA_INVERSION_DEFAULT,
  TASAS_INICIALES,
  TEMA_DEFAULT,
  TEMAS,
  TIPOS_REGLA_INVERSION,
  VERSION_ESQUEMA,
} from '../config.js';
import { esClaveMesValida, fechaEnMes } from '../util/fechas.js';
import { crearId } from '../util/id.js';

const PATRON_MONEDA = /^[A-Z]{3}$/;
const PATRON_COLOR = /^#[0-9a-f]{6}$/i;
const PATRON_FECHA = /^\d{4}-\d{2}-\d{2}$/;

function aEntero(valor) {
  const numero = Number(valor);
  return Number.isFinite(numero) ? Math.round(numero) : 0;
}

function esObjeto(valor) {
  return Boolean(valor) && typeof valor === 'object' && !Array.isArray(valor);
}

/** Ajustes por defecto de una instalación nueva. */
export function crearAjustesIniciales() {
  return {
    monedaBase: MONEDA_BASE_DEFAULT,
    monedas: MONEDAS_INICIALES.map((codigo) => ({ codigo, activa: true })),
    tema: TEMA_DEFAULT,
    categorias: CATEGORIAS_INICIALES.map((categoria, indice) => ({
      id: categoria.id,
      nombre: categoria.nombre,
      color: categoria.color,
      orden: indice,
      archivada: false,
    })),
    plantillaIngresos: [],
    plantillaFijos: [],
    presupuestosBase: Object.fromEntries(
      CATEGORIAS_INICIALES.map((categoria) => [categoria.id, 0]),
    ),
    reglaInversion: { ...REGLA_INVERSION_DEFAULT },
    tasas: {
      base: MONEDA_TASAS,
      rates: { ...TASAS_INICIALES },
      actualizado: null,
    },
  };
}

/** Estado completo de una instalación nueva. */
export function crearEstadoInicial() {
  return {
    version: VERSION_ESQUEMA,
    ajustes: crearAjustesIniciales(),
    meses: {},
  };
}

function pendientesArrastrados(mesAnterior) {
  if (!esObjeto(mesAnterior)) return [];

  const pendientes = [];

  for (const fijo of mesAnterior.gastosFijos ?? []) {
    if (!esObjeto(fijo) || fijo.pagado === true) continue;
    pendientes.push({
      id: crearId(),
      mesOrigen: typeof mesAnterior.clave === 'string' ? mesAnterior.clave : '',
      gastoFijoId: typeof fijo.id === 'string' ? fijo.id : '',
      nombre: textoPlantilla(fijo.nombre, 'Gasto fijo'),
      monto: aEntero(fijo.monto),
      fechaPago: null,
    });
  }

  for (const pendiente of mesAnterior.pagosPendientes ?? []) {
    if (!esObjeto(pendiente) || pendiente.fechaPago) continue;
    pendientes.push({
      id: crearId(),
      mesOrigen: typeof pendiente.mesOrigen === 'string' ? pendiente.mesOrigen : '',
      gastoFijoId: typeof pendiente.gastoFijoId === 'string' ? pendiente.gastoFijoId : '',
      nombre: textoPlantilla(pendiente.nombre, 'Pendiente'),
      monto: aEntero(pendiente.monto),
      fechaPago: null,
    });
  }

  return pendientes;
}

/**
 * Crea un mes vacío precargando plantillas y presupuestos base.
 * Se usa al cargar el primer dato de un mes (Hito 2 en adelante).
 * @param {string} clave Clave `YYYY-MM`.
 * @param {object} ajustes Ajustes vigentes.
 * @param {object|null} mesAnterior Mes inmediatamente anterior (para arrastrar impagos).
 */
export function crearMes(clave, ajustes, mesAnterior = null) {
  const tasas = { ...ajustes.tasas.rates };

  return {
    clave,
    creado: new Date().toISOString(),
    ingresosRecurrentes: (ajustes.plantillaIngresos ?? []).map((plantilla) => ({
      id: crearId(),
      nombre: plantilla.nombre,
      fecha: fechaEnMes(clave, 1),
      monto: aEntero(plantilla.monto),
      moneda: plantilla.moneda ?? ajustes.monedaBase,
      tasas: { ...tasas },
    })),
    ingresosExtra: [],
    gastos: [],
    gastosFijos: (ajustes.plantillaFijos ?? []).map((plantilla) => ({
      id: crearId(),
      nombre: plantilla.nombre,
      monto: aEntero(plantilla.monto),
      pagado: false,
      fechaPago: null,
    })),
    pagosPendientes: pendientesArrastrados(mesAnterior),
    presupuestos: Object.fromEntries(
      (ajustes.categorias ?? []).map((categoria) => [
        categoria.id,
        categoria.archivada ? 0 : aEntero(ajustes.presupuestosBase?.[categoria.id]),
      ]),
    ),
    inversion: {
      reglaOverride: null,
      invertido: 0,
    },
  };
}

/**
 * Completa y valida el estado leído de storage sin perder datos originales.
 * Devuelve siempre un estado con la forma actual del esquema.
 */
export function normalizarEstado(datos) {
  const inicial = crearEstadoInicial();
  if (!esObjeto(datos)) return inicial;

  const ajustes = normalizarAjustes(datos.ajustes, inicial.ajustes);
  const meses = {};

  if (esObjeto(datos.meses)) {
    for (const [clave, mes] of Object.entries(datos.meses)) {
      if (!esClaveMesValida(clave) || !esObjeto(mes)) continue;
      meses[clave] = normalizarMes(clave, mes);
    }
  }

  return { version: VERSION_ESQUEMA, ajustes, meses };
}

function normalizarAjustes(guardados, base) {
  if (!esObjeto(guardados)) return base;

  const monedas = normalizarMonedas(guardados.monedas, base.monedas);
  const codigos = new Set(monedas.map((moneda) => moneda.codigo));
  const monedaBase = codigos.has(guardados.monedaBase)
    ? guardados.monedaBase
    : monedas.find((moneda) => moneda.activa)?.codigo ?? MONEDA_BASE_DEFAULT;

  if (!codigos.has(monedaBase)) monedas.push({ codigo: monedaBase, activa: true });
  for (const moneda of monedas) {
    if (moneda.codigo === monedaBase) moneda.activa = true;
  }

  const categorias = normalizarCategorias(guardados.categorias, base.categorias);
  const presupuestosBase = {};
  for (const categoria of categorias) {
    presupuestosBase[categoria.id] = aEntero(guardados.presupuestosBase?.[categoria.id]);
  }

  return {
    monedaBase,
    monedas,
    tema: TEMAS.includes(guardados.tema) ? guardados.tema : base.tema,
    categorias,
    plantillaIngresos: normalizarPlantillaIngresos(guardados.plantillaIngresos),
    plantillaFijos: normalizarPlantillaFijos(guardados.plantillaFijos),
    presupuestosBase,
    reglaInversion: normalizarRegla(guardados.reglaInversion, base.reglaInversion),
    tasas: normalizarTasasGuardadas(guardados.tasas, base.tasas),
  };
}

function normalizarMonedas(guardadas, base) {
  if (!Array.isArray(guardadas) || guardadas.length === 0) return base.map((m) => ({ ...m }));

  const vistas = new Set();
  const monedas = [];

  for (const moneda of guardadas) {
    const codigo = typeof moneda?.codigo === 'string' ? moneda.codigo.toUpperCase() : '';
    if (!PATRON_MONEDA.test(codigo) || vistas.has(codigo)) continue;
    vistas.add(codigo);
    monedas.push({ codigo, activa: moneda.activa !== false });
  }

  return monedas.length ? monedas : base.map((m) => ({ ...m }));
}

function normalizarCategorias(guardadas, base) {
  if (!Array.isArray(guardadas) || guardadas.length === 0) {
    return base.map((categoria) => ({ ...categoria }));
  }

  const ids = new Set();
  const categorias = [];

  guardadas.forEach((categoria, indice) => {
    if (!esObjeto(categoria) || typeof categoria.id !== 'string' || ids.has(categoria.id)) return;
    ids.add(categoria.id);
    categorias.push({
      id: categoria.id,
      nombre: typeof categoria.nombre === 'string' && categoria.nombre.trim()
        ? categoria.nombre.trim()
        : categoria.id,
      color: PATRON_COLOR.test(categoria.color ?? '') ? categoria.color : '#94a3b8',
      orden: Number.isFinite(categoria.orden) ? categoria.orden : indice,
      archivada: categoria.archivada === true,
    });
  });

  return categorias.length ? categorias : base.map((categoria) => ({ ...categoria }));
}

function normalizarRegla(regla, base) {
  if (!esObjeto(regla) || !TIPOS_REGLA_INVERSION.includes(regla.tipo)) return { ...base };
  const valor = Number(regla.valor);
  if (!Number.isFinite(valor) || valor < 0) return { ...base };
  return {
    tipo: regla.tipo,
    valor: regla.tipo === 'fijo' ? aEntero(valor) : valor,
  };
}

function normalizarTasasGuardadas(guardadas, base) {
  const rates = {};

  if (esObjeto(guardadas?.rates)) {
    for (const [codigo, valor] of Object.entries(guardadas.rates)) {
      const numero = Number(valor);
      if (PATRON_MONEDA.test(codigo) && Number.isFinite(numero) && numero > 0) {
        rates[codigo] = numero;
      }
    }
  }

  if (Object.keys(rates).length === 0) Object.assign(rates, base.rates);
  rates[MONEDA_TASAS] = 1;

  return {
    base: MONEDA_TASAS,
    rates,
    actualizado: typeof guardadas?.actualizado === 'string' ? guardadas.actualizado : null,
  };
}

function normalizarPlantillaIngresos(lista) {
  if (!Array.isArray(lista)) return [];

  return lista.filter(esObjeto).map((plantilla) => ({
    id: typeof plantilla.id === 'string' ? plantilla.id : crearId(),
    nombre: textoPlantilla(plantilla.nombre, 'Ingreso'),
    monto: aEntero(plantilla.monto),
    moneda: PATRON_MONEDA.test(plantilla.moneda ?? '')
      ? plantilla.moneda
      : MONEDA_BASE_DEFAULT,
  }));
}

function normalizarPlantillaFijos(lista) {
  if (!Array.isArray(lista)) return [];

  return lista.filter(esObjeto).map((plantilla) => ({
    id: typeof plantilla.id === 'string' ? plantilla.id : crearId(),
    nombre: textoPlantilla(plantilla.nombre, 'Gasto fijo'),
    monto: aEntero(plantilla.monto),
  }));
}

function textoPlantilla(valor, porDefecto) {
  return typeof valor === 'string' && valor.trim() ? valor.trim() : porDefecto;
}

function normalizarMes(clave, guardado) {
  return {
    clave,
    creado: typeof guardado.creado === 'string' ? guardado.creado : new Date().toISOString(),
    ingresosRecurrentes: normalizarLista(guardado.ingresosRecurrentes, normalizarIngresoRecurrente),
    ingresosExtra: normalizarLista(guardado.ingresosExtra, normalizarIngresoExtra),
    gastos: normalizarLista(guardado.gastos, normalizarGasto),
    gastosFijos: normalizarLista(guardado.gastosFijos, normalizarGastoFijo),
    pagosPendientes: normalizarLista(guardado.pagosPendientes, normalizarPagoPendiente),
    presupuestos: normalizarPresupuestos(guardado.presupuestos),
    inversion: {
      reglaOverride: normalizarReglaOverride(guardado.inversion?.reglaOverride),
      invertido: aEntero(guardado.inversion?.invertido),
    },
  };
}

function normalizarLista(lista, normalizador) {
  if (!Array.isArray(lista)) return [];
  return lista.map(normalizador).filter(Boolean);
}

function baseMovimiento(movimiento) {
  return {
    id: typeof movimiento.id === 'string' ? movimiento.id : crearId(),
    fecha: PATRON_FECHA.test(movimiento.fecha ?? '') ? movimiento.fecha : '',
    monto: aEntero(movimiento.monto),
    moneda: PATRON_MONEDA.test(movimiento.moneda ?? '') ? movimiento.moneda : MONEDA_BASE_DEFAULT,
    tasas: normalizarTasasMovimiento(movimiento.tasas),
  };
}

function normalizarIngresoRecurrente(movimiento) {
  if (!esObjeto(movimiento)) return null;
  return {
    ...baseMovimiento(movimiento),
    nombre: textoPlantilla(movimiento.nombre, 'Ingreso'),
  };
}

function normalizarIngresoExtra(movimiento) {
  if (!esObjeto(movimiento)) return null;
  return {
    ...baseMovimiento(movimiento),
    descripcion: textoPlantilla(movimiento.descripcion, 'Ingreso extra'),
  };
}

function normalizarGasto(movimiento) {
  if (!esObjeto(movimiento)) return null;
  return {
    ...baseMovimiento(movimiento),
    descripcion: textoPlantilla(movimiento.descripcion, 'Gasto'),
    categoriaId: typeof movimiento.categoriaId === 'string' ? movimiento.categoriaId : '',
  };
}

function normalizarGastoFijo(fijo) {
  if (!esObjeto(fijo)) return null;
  return {
    id: typeof fijo.id === 'string' ? fijo.id : crearId(),
    nombre: textoPlantilla(fijo.nombre, 'Gasto fijo'),
    monto: aEntero(fijo.monto),
    pagado: fijo.pagado === true,
    fechaPago: PATRON_FECHA.test(fijo.fechaPago ?? '') ? fijo.fechaPago : null,
  };
}

function normalizarPagoPendiente(pago) {
  if (!esObjeto(pago)) return null;
  return {
    id: typeof pago.id === 'string' ? pago.id : crearId(),
    mesOrigen: esClaveMesValida(pago.mesOrigen) ? pago.mesOrigen : '',
    gastoFijoId: typeof pago.gastoFijoId === 'string' ? pago.gastoFijoId : '',
    nombre: textoPlantilla(pago.nombre, 'Pendiente'),
    monto: aEntero(pago.monto),
    fechaPago: PATRON_FECHA.test(pago.fechaPago ?? '') ? pago.fechaPago : null,
  };
}

function normalizarPresupuestos(guardados) {
  if (!esObjeto(guardados)) return {};
  const presupuestos = {};
  for (const [categoriaId, monto] of Object.entries(guardados)) {
    if (typeof categoriaId === 'string' && categoriaId) presupuestos[categoriaId] = aEntero(monto);
  }
  return presupuestos;
}

function normalizarReglaOverride(regla) {
  if (!esObjeto(regla) || !TIPOS_REGLA_INVERSION.includes(regla.tipo)) return null;
  const valor = Number(regla.valor);
  if (!Number.isFinite(valor) || valor < 0) return null;
  return {
    tipo: regla.tipo,
    valor: regla.tipo === 'fijo' ? aEntero(valor) : valor,
  };
}

function normalizarTasasMovimiento(tasas) {
  if (!esObjeto(tasas)) return null;
  const rates = {};
  for (const [codigo, valor] of Object.entries(tasas)) {
    const numero = Number(valor);
    if (PATRON_MONEDA.test(codigo) && Number.isFinite(numero) && numero > 0) {
      rates[codigo] = numero;
    }
  }
  return Object.keys(rates).length ? rates : null;
}
