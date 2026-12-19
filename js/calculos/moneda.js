/**
 * Conversión de monedas.
 * Todos los montos están en centavos enteros y las tasas usan base USD
 * (1 USD = tasas[moneda]). El redondeo se hace una sola vez al final.
 */

/** Valida una tabla de tasas respecto a USD. */
export function esTasasValidas(tasas) {
  return Boolean(tasas) && typeof tasas === 'object';
}

/**
 * Convierte centavos de una moneda a otra con una foto de tasas.
 * Si falta una tasa, devuelve 0: nunca inventa valores.
 * @param {number} centavos
 * @param {string} monedaOrigen
 * @param {string} monedaDestino
 * @param {Record<string, number>} tasas 1 USD = tasas[moneda]
 * @returns {number} Centavos enteros en la moneda destino.
 */
export function convertir(centavos, monedaOrigen, monedaDestino, tasas) {
  if (!Number.isFinite(centavos)) return 0;
  if (monedaOrigen === monedaDestino) return Math.round(centavos);
  if (!esTasasValidas(tasas)) return 0;

  const tasaOrigen = tasas[monedaOrigen];
  const tasaDestino = tasas[monedaDestino];

  if (!Number.isFinite(tasaOrigen) || !Number.isFinite(tasaDestino)) return 0;
  if (tasaOrigen <= 0 || tasaDestino <= 0) return 0;

  return Math.round((centavos * tasaDestino) / tasaOrigen);
}

/** Convierte centavos de una moneda a la moneda base. */
export function aBase(centavos, moneda, tasas, monedaBase) {
  return convertir(centavos, moneda, monedaBase, tasas);
}

/** Convierte centavos de una moneda a dólares. */
export function aUSD(centavos, moneda, tasas) {
  return convertir(centavos, moneda, 'USD', tasas);
}
