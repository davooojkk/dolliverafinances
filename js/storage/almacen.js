/**
 * Persistencia del estado completo en localStorage.
 * Lectura versionada, escritura, respaldo de datos ilegibles y borrado.
 * No calcula ni formatea: solo guarda y devuelve datos.
 */

import { CLAVE_STORAGE, CLAVE_STORAGE_CORRUPTO } from '../config.js';
import { crearEstadoInicial, normalizarEstado } from './esquema.js';
import { migrar } from './migraciones.js';

function esObjeto(valor) {
  return Boolean(valor) && typeof valor === 'object' && !Array.isArray(valor);
}

function respaldarIlegible(crudo) {
  try {
    localStorage.setItem(CLAVE_STORAGE_CORRUPTO, crudo);
  } catch (error) {
    console.error('[storage] No se pudo respaldar el estado ilegible.', error);
  }
}

/**
 * Lee el estado persistido y lo devuelve normalizado.
 * Si no hay datos, crea y guarda el estado inicial.
 * Si el JSON está roto, conserva una copia y arranca de cero.
 * @returns {{ datos: object, esNuevo: boolean, recuperado: boolean }}
 */
export function cargarEstado() {
  let crudo = null;

  try {
    crudo = localStorage.getItem(CLAVE_STORAGE);
  } catch (error) {
    console.error('[storage] localStorage no está disponible.', error);
    return { datos: crearEstadoInicial(), esNuevo: true, recuperado: false };
  }

  if (!crudo) {
    const datos = crearEstadoInicial();
    guardarEstado(datos);
    return { datos, esNuevo: true, recuperado: false };
  }

  try {
    const parseado = JSON.parse(crudo);
    if (!esObjeto(parseado)) throw new Error('El estado guardado no es un objeto.');

    const datos = normalizarEstado(migrar(parseado));
    return { datos, esNuevo: false, recuperado: false };
  } catch (error) {
    console.error('[storage] El estado guardado no se pudo leer; se conserva una copia.', error);
    respaldarIlegible(crudo);

    const datos = crearEstadoInicial();
    guardarEstado(datos);
    return { datos, esNuevo: true, recuperado: true };
  }
}

/**
 * Guarda el estado completo.
 * @param {object} datos Estado normalizado.
 * @returns {boolean} `true` si se pudo persistir.
 */
export function guardarEstado(datos) {
  try {
    localStorage.setItem(CLAVE_STORAGE, JSON.stringify(datos));
    return true;
  } catch (error) {
    console.error('[storage] No se pudo guardar el estado.', error);
    return false;
  }
}

/**
 * Borra el estado guardado y la copia de respaldo ilegible.
 * @returns {boolean} `true` si la operación no lanzó errores.
 */
export function borrarEstado() {
  try {
    localStorage.removeItem(CLAVE_STORAGE);
    localStorage.removeItem(CLAVE_STORAGE_CORRUPTO);
    return true;
  } catch (error) {
    console.error('[storage] No se pudo borrar el estado.', error);
    return false;
  }
}
