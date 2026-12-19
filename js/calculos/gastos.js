/**
 * Filtros, orden y totales de listas de gastos variables.
 * Funciones puras; montos en centavos de la moneda base.
 */

import { montoEnBase } from './totales.js';

export const ORDENES_GASTOS = ['fecha-desc', 'fecha-asc', 'monto-desc', 'monto-asc'];

/**
 * Filtra gastos por categoría, moneda y texto en la descripción.
 * @param {object[]} gastos
 * @param {{ categoriaId?: string, moneda?: string, texto?: string }} filtros
 */
export function filtrarGastos(gastos, filtros = {}) {
  const texto = String(filtros.texto ?? '').trim().toLowerCase();
  const categoriaId = filtros.categoriaId || '';
  const moneda = filtros.moneda || '';

  return (gastos ?? []).filter((gasto) => {
    if (categoriaId && gasto.categoriaId !== categoriaId) return false;
    if (moneda && gasto.moneda !== moneda) return false;
    if (texto && !String(gasto.descripcion ?? '').toLowerCase().includes(texto)) return false;
    return true;
  });
}

/**
 * Ordena gastos por fecha o por monto en moneda base.
 * Devuelve una copia; no modifica el arreglo original.
 */
export function ordenarGastos(gastos, orden = 'fecha-desc', ajustes) {
  const lista = [...(gastos ?? [])];
  const compararFecha = (a, b) => String(a.fecha).localeCompare(String(b.fecha));
  const compararMonto = (a, b) => montoEnBase(a, ajustes) - montoEnBase(b, ajustes);

  switch (orden) {
    case 'fecha-asc':
      return lista.sort((a, b) => compararFecha(a, b) || compararMonto(a, b));
    case 'monto-desc':
      return lista.sort((a, b) => compararMonto(b, a) || compararFecha(b, a));
    case 'monto-asc':
      return lista.sort((a, b) => compararMonto(a, b) || compararFecha(a, b));
    case 'fecha-desc':
    default:
      return lista.sort((a, b) => compararFecha(b, a) || compararMonto(b, a));
  }
}

/** Total de una lista de gastos en moneda base. */
export function totalGastosEnBase(gastos, ajustes) {
  return (gastos ?? []).reduce((total, gasto) => total + montoEnBase(gasto, ajustes), 0);
}
