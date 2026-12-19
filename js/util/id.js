/**
 * Generación de identificadores únicos para movimientos, meses y entidades.
 */

/** Devuelve un identificador único (UUID v4 si el navegador lo soporta). */
export function crearId() {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  const aleatorio = Math.random().toString(36).slice(2, 10);
  return `id_${Date.now().toString(36)}_${aleatorio}`;
}
