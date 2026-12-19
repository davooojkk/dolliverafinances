/**
 * Historial anual: filas por mes y totales acumulados del año.
 * Funciones puras; todos los montos en centavos de la moneda base.
 */

import { esClaveMesValida } from '../util/fechas.js';
import { indicadoresMes } from './totales.js';

const CAMPOS_TOTALES = [
  'ingresos',
  'gastosFijos',
  'gastosVariables',
  'gastoTotal',
  'sobrante',
  'deberiaInvertir',
  'invertido',
  'diferenciaInversion',
  'paraGastar',
];

/** Claves de mes registradas, ordenadas de forma ascendente. */
export function clavesOrdenadas(meses) {
  return Object.keys(meses ?? {}).filter(esClaveMesValida).sort();
}

/** Claves de mes de un año concreto. */
export function clavesDelAnio(meses, anio) {
  return clavesOrdenadas(meses).filter((clave) => clave.startsWith(`${anio}-`));
}

/** Años que tienen al menos un mes registrado, de más reciente a más antiguo. */
export function aniosConDatos(meses) {
  const anios = new Set();
  for (const clave of clavesOrdenadas(meses)) anios.add(Number(clave.slice(0, 4)));
  return [...anios].sort((a, b) => b - a);
}

/** Resumen de un mes para la tabla de historial. */
export function resumenMes(mes, ajustes) {
  const indicadores = indicadoresMes(mes, ajustes);
  return {
    clave: mes.clave,
    ingresos: indicadores.ingresos,
    gastosFijos: indicadores.gastosFijos,
    gastosVariables: indicadores.gastosVariables,
    gastoTotal: indicadores.gastoTotal,
    sobrante: indicadores.sobrante,
    deberiaInvertir: indicadores.deberiaInvertir,
    invertido: indicadores.invertido,
    diferenciaInversion: indicadores.diferenciaInversion,
    paraGastar: indicadores.paraGastar,
  };
}

/**
 * Resumen anual: una fila por mes registrado y totales acumulados.
 * @param {object} meses Mapa `YYYY-MM` → mes.
 * @param {object} ajustes Ajustes vigentes.
 * @param {number} anio
 */
export function resumenAnual(meses, ajustes, anio) {
  const filas = clavesDelAnio(meses, anio).map((clave) => resumenMes(meses[clave], ajustes));

  const totales = Object.fromEntries(CAMPOS_TOTALES.map((campo) => [campo, 0]));
  for (const fila of filas) {
    for (const campo of CAMPOS_TOTALES) totales[campo] += fila[campo];
  }

  return { anio, filas, totales };
}
