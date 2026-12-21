/**
 * Agregados por categoría: gasto, presupuesto, diferencia y totales.
 * Funciones puras; todos los montos en centavos de la moneda base.
 */

import { montoEnBase } from './totales.js';

/** Categorías ordenadas según el ajuste `orden`. */
export function categoriasOrdenadas(ajustes) {
  return [...ajustes.categorias].sort((a, b) => a.orden - b.orden);
}

/**
 * Gasto acumulado por categoría en el mes.
 * @returns {Record<string, number>} Centavos en moneda base por `categoriaId`.
 */
export function gastoPorCategoria(mes, ajustes) {
  const acumulado = {};

  for (const categoria of ajustes.categorias) acumulado[categoria.id] = 0;

  for (const gasto of mes?.gastos ?? []) {
    const categoriaId = gasto.categoriaId;
    if (!categoriaId) continue;
    acumulado[categoriaId] = (acumulado[categoriaId] ?? 0) + montoEnBase(gasto, ajustes);
  }

  return acumulado;
}

/**
 * Categorías que se muestran en el mes.
 * Una categoría activa siempre aparece (aunque tenga 0).
 * Una archivada aparece solo en los meses donde tiene datos.
 */
export function categoriasVisibles(mes, ajustes) {
  const gastos = gastoPorCategoria(mes, ajustes);

  return categoriasOrdenadas(ajustes).filter((categoria) => {
    if (!categoria.archivada) return true;
    const tieneGasto = (gastos[categoria.id] ?? 0) > 0;
    const tienePresupuesto = (mes?.presupuestos?.[categoria.id] ?? 0) > 0;
    return tieneGasto || tienePresupuesto;
  });
}

/**
 * Filas de presupuesto vs gastado por categoría.
 * @returns {Array<{id:string, nombre:string, color:string, presupuesto:number, gastado:number, diferencia:number, excedida:boolean}>}
 */
export function filasPresupuesto(mes, ajustes) {
  const gastos = gastoPorCategoria(mes, ajustes);

  return categoriasVisibles(mes, ajustes).map((categoria) => {
    const presupuesto = mes?.presupuestos?.[categoria.id] ?? 0;
    const gastado = gastos[categoria.id] ?? 0;

    return {
      id: categoria.id,
      nombre: categoria.nombre,
      color: categoria.color,
      presupuesto,
      gastado,
      diferencia: presupuesto - gastado,
      excedida: gastado > presupuesto,
    };
  });
}

/** Total de presupuesto de las filas visibles. */
export function totalPresupuesto(filas) {
  return filas.reduce((total, fila) => total + fila.presupuesto, 0);
}

/** Total gastado de las filas visibles. */
export function totalGastado(filas) {
  return filas.reduce((total, fila) => total + fila.gastado, 0);
}

/** Diferencia total: presupuesto − gastado. */
export function totalDiferencia(filas) {
  return filas.reduce((total, fila) => total + fila.diferencia, 0);
}
