/**
 * Cliente de cotizaciones: consulta exchangerate.fun (base USD).
 * No toca estado ni DOM: devuelve tasas validadas o lanza un error.
 */

import { API_COTIZACIONES_URL, MONEDA_TASAS, MONEDAS_CURADAS } from '../config.js';

const PATRON_MONEDA = /^[A-Z]{3}$/;

/**
 * Consulta las cotizaciones actuales respecto a USD.
 * @param {{ timeoutMs?: number, fetchImpl?: typeof fetch }} opciones
 * @returns {Promise<{ rates: Record<string, number> }>}
 */
export async function obtenerCotizacionesUSD({ timeoutMs = 10000, fetchImpl = globalThis.fetch } = {}) {
  if (typeof fetchImpl !== 'function') {
    throw new Error('fetch no está disponible en este entorno.');
  }

  const controlador = new AbortController();
  const temporizador = setTimeout(() => controlador.abort(), timeoutMs);

  try {
    const respuesta = await fetchImpl(API_COTIZACIONES_URL, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      signal: controlador.signal,
    });

    if (!respuesta.ok) throw new Error(`La API respondió ${respuesta.status}.`);

    const cuerpo = await respuesta.json();
    const origen = cuerpo?.rates;
    if (!origen || typeof origen !== 'object' || Array.isArray(origen)) {
      throw new Error('La API devolvió una respuesta sin tasas.');
    }

    const codigosCurados = new Set(MONEDAS_CURADAS.map((moneda) => moneda.codigo));
    const rates = {};
    for (const [crudo, valor] of Object.entries(origen)) {
      const codigo = crudo.toUpperCase();
      if (!PATRON_MONEDA.test(codigo) || !codigosCurados.has(codigo)) continue;
      const numero = Number(valor);
      if (Number.isFinite(numero) && numero > 0) rates[codigo] = numero;
    }
    rates[MONEDA_TASAS] = 1;

    if (Object.keys(rates).length <= 1) {
      throw new Error('La API no devolvió cotizaciones utilizables.');
    }

    return { rates };
  } finally {
    clearTimeout(temporizador);
  }
}
