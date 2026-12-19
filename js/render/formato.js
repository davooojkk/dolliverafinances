/**
 * Formato de cifras y fechas para mostrar en la interfaz.
 * Los datos viajan en centavos enteros; acá se convierten a texto.
 */

import { LOCALE } from '../config.js';

const formateadoresMoneda = new Map();

function formateadorMoneda(moneda) {
  let formateador = formateadoresMoneda.get(moneda);
  if (!formateador) {
    formateador = new Intl.NumberFormat(LOCALE, {
      style: 'currency',
      currency: moneda,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    formateadoresMoneda.set(moneda, formateador);
  }
  return formateador;
}

/**
 * Formatea centavos como moneda local (por ejemplo `R$ 1.234,56`).
 * @param {number} centavos
 * @param {string} moneda Código ISO de 3 letras.
 */
export function formatearMonto(centavos, moneda) {
  const valor = (Number.isFinite(centavos) ? centavos : 0) / 100;
  try {
    return formateadorMoneda(moneda).format(valor);
  } catch {
    return `${moneda} ${valor.toFixed(2)}`;
  }
}

/** Formatea una tasa de cambio con hasta 4 decimales. */
export function formatearTasa(valor) {
  if (!Number.isFinite(valor)) return '—';
  return new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 4 }).format(valor);
}

/** Formatea una fecha y hora ISO como texto local corto. */
export function formatearFechaHora(iso) {
  const fecha = new Date(iso);
  if (Number.isNaN(fecha.getTime())) return '—';
  return new Intl.DateTimeFormat(LOCALE, {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(fecha);
}
