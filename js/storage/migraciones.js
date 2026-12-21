/**
 * Cadena de migraciones del estado persistido.
 * Cada paso transforma los datos de la versión N-1 a la versión N.
 *
 * Para agregar una migración:
 * 1. Subir `VERSION_ESQUEMA` en config.js.
 * 2. Registrar la función en `MIGRACIONES` con la versión de destino como clave.
 * 3. No borrar migraciones antiguas: son el historial del esquema.
 */

import { VERSION_ESQUEMA } from '../config.js';

export const MIGRACIONES = {
  // 2: (datos) => ({ ...datos, version: 2, nuevoCampo: valorPorDefecto }),
};

/**
 * Aplica en cadena las migraciones pendientes hasta la versión actual.
 * Si falta un paso, devuelve los datos tal cual para no corromperlos.
 * @param {object} datos Estado leído de storage.
 * @returns {object} Estado migrado (sin normalizar).
 */
export function migrar(datos) {
  if (!datos || typeof datos !== 'object') return datos;

  let version = Number.isInteger(datos.version) ? datos.version : 1;
  let actual = datos;

  while (version < VERSION_ESQUEMA) {
    const paso = MIGRACIONES[version + 1];
    if (typeof paso !== 'function') break;

    actual = paso(actual);
    version += 1;
    actual = { ...actual, version };
  }

  return actual;
}
