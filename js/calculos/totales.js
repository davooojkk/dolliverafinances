/**
 * Totales e indicadores del mes.
 * Funciones puras: reciben mes y ajustes, devuelven centavos enteros en moneda base.
 */

import { aBase } from './moneda.js';
import { TIPOS_REGLA_INVERSION } from '../config.js';

/**
 * Monto en centavos de la moneda base de un movimiento.
 * Usa la foto de tasas guardada con el movimiento y completa con las tasas
 * vigentes las monedas que falten en esa foto (por ejemplo, una moneda base
 * nueva que no existía al cargar el movimiento).
 */
export function montoEnBase(movimiento, ajustes) {
  const vigentes = ajustes?.tasas?.rates ?? {};
  const foto = movimiento?.tasas && typeof movimiento.tasas === 'object'
    ? movimiento.tasas
    : {};
  const tasas = { ...vigentes, ...foto };
  return aBase(movimiento?.monto ?? 0, movimiento?.moneda, tasas, ajustes.monedaBase);
}

/** Suma de ingresos recurrentes en moneda base. */
export function totalIngresosRecurrentes(mes, ajustes) {
  return (mes?.ingresosRecurrentes ?? []).reduce(
    (total, movimiento) => total + montoEnBase(movimiento, ajustes),
    0,
  );
}

/** Suma de ingresos extra en moneda base. */
export function totalIngresosExtra(mes, ajustes) {
  return (mes?.ingresosExtra ?? []).reduce(
    (total, movimiento) => total + montoEnBase(movimiento, ajustes),
    0,
  );
}

/** Ingresos totales del mes: recurrentes + extra. */
export function totalIngresos(mes, ajustes) {
  return totalIngresosRecurrentes(mes, ajustes) + totalIngresosExtra(mes, ajustes);
}

/** Suma de gastos fijos. Ya están expresados en moneda base. */
export function totalGastosFijos(mes) {
  return (mes?.gastosFijos ?? []).reduce(
    (total, fijo) => total + (Number.isFinite(fijo?.monto) ? fijo.monto : 0),
    0,
  );
}

/** Suma de gastos variables en moneda base. */
export function totalGastosVariables(mes, ajustes) {
  return (mes?.gastos ?? []).reduce(
    (total, gasto) => total + montoEnBase(gasto, ajustes),
    0,
  );
}

/** Gasto total del mes: fijos + variables. */
export function gastoTotal(mes, ajustes) {
  return totalGastosFijos(mes) + totalGastosVariables(mes, ajustes);
}

/** Sobrante del mes: ingresos − gasto total. */
export function sobrante(mes, ajustes) {
  return totalIngresos(mes, ajustes) - gastoTotal(mes, ajustes);
}

/** Base de inversión: solo ingresos recurrentes (los extra nunca cuentan). */
export function baseInversion(mes, ajustes) {
  return totalIngresosRecurrentes(mes, ajustes);
}

/** Indica si una regla de inversión tiene forma válida. */
export function esReglaInversionValida(regla) {
  return Boolean(regla)
    && TIPOS_REGLA_INVERSION.includes(regla.tipo)
    && Number.isFinite(regla.valor)
    && regla.valor >= 0;
}

/** Regla vigente: el override del mes pisa solo a ese mes. */
export function reglaInversionVigente(mes, ajustes) {
  const override = mes?.inversion?.reglaOverride;
  return esReglaInversionValida(override) ? override : ajustes.reglaInversion;
}

/**
 * Monto que «deberíamos invertir» según la regla vigente.
 * Porcentaje: base × valor / 100. Fijo: valor (ya en centavos de la moneda base).
 */
export function deberiaInvertir(mes, ajustes) {
  const regla = reglaInversionVigente(mes, ajustes);
  if (!esReglaInversionValida(regla)) return 0;
  if (regla.tipo === 'fijo') return Math.round(regla.valor);
  return Math.round((baseInversion(mes, ajustes) * regla.valor) / 100);
}

/** Monto invertido del mes (manual, en moneda base). */
export function invertido(mes) {
  const monto = mes?.inversion?.invertido;
  return Number.isFinite(monto) ? Math.round(monto) : 0;
}

/** Diferencia de inversión: invertido − deberíamos invertir. */
export function diferenciaInversion(mes, ajustes) {
  return invertido(mes) - deberiaInvertir(mes, ajustes);
}

/** Para gastar: sobrante − invertido. */
export function paraGastar(mes, ajustes) {
  return sobrante(mes, ajustes) - invertido(mes);
}

/**
 * Todos los indicadores del mes en un solo objeto.
 * @param {object|null} mes Mes normalizado o `null` si todavía no existe.
 * @param {object} ajustes Ajustes vigentes.
 */
export function indicadoresMes(mes, ajustes) {
  const ingresosRecurrentes = totalIngresosRecurrentes(mes, ajustes);
  const ingresosExtra = totalIngresosExtra(mes, ajustes);
  const ingresos = ingresosRecurrentes + ingresosExtra;
  const gastosFijos = totalGastosFijos(mes);
  const gastosVariables = totalGastosVariables(mes, ajustes);
  const gasto = gastosFijos + gastosVariables;
  const base = ingresosRecurrentes;
  const regla = reglaInversionVigente(mes, ajustes);
  const montoInvertido = invertido(mes);

  const montoDeberia = esReglaInversionValida(regla)
    ? (regla.tipo === 'fijo' ? Math.round(regla.valor) : Math.round((base * regla.valor) / 100))
    : 0;

  return {
    ingresos,
    ingresosRecurrentes,
    ingresosExtra,
    gastosFijos,
    gastosVariables,
    gastoTotal: gasto,
    sobrante: ingresos - gasto,
    baseInversion: base,
    reglaInversion: regla,
    deberiaInvertir: montoDeberia,
    invertido: montoInvertido,
    diferenciaInversion: montoInvertido - montoDeberia,
    paraGastar: ingresos - gasto - montoInvertido,
  };
}
