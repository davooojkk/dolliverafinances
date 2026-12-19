/**
 * Escape de texto dinámico antes de interpolarlo en plantillas HTML.
 */

const ENTIDADES = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

/** Convierte caracteres reservados de HTML en entidades. */
export function escaparHtml(texto) {
  return String(texto ?? '').replace(/[&<>"']/g, (caracter) => ENTIDADES[caracter]);
}
