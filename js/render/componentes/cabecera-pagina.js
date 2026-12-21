/**
 * Cabecera común de página: h1 con el nombre de la vista, control opcional,
 * descripción breve y acciones.
 */

import { escaparHtml } from '../escapar.js';

/**
 * @param {{
 *   id: string,
 *   titulo: string,
 *   descripcion?: string,
 *   control?: string,
 *   acciones?: string,
 * }} opciones
 *   `descripcion`, `control` y `acciones` son HTML ya escapado por la vista.
 * @returns {string} HTML de la cabecera.
 */
export function cabeceraPagina({
  id,
  titulo,
  descripcion = '',
  control = '',
  acciones = '',
}) {
  const idSeguro = escaparHtml(id);
  const tieneAcciones = Boolean(acciones);

  return `
    <header class="cabecera-pagina${tieneAcciones ? ' cabecera-pagina--con-acciones' : ''}">
      <div class="cabecera-pagina__titulo-fila">
        <h1 class="cabecera-pagina__titulo" id="${idSeguro}">${escaparHtml(titulo)}</h1>
        ${control}
      </div>
      ${descripcion ? `<p class="cabecera-pagina__descripcion">${descripcion}</p>` : ''}
      ${tieneAcciones ? `<div class="cabecera-pagina__acciones">${acciones}</div>` : ''}
    </header>`;
}
