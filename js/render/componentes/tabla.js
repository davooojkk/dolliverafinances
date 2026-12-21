/**
 * Helpers de tabla responsiva: roles ARIA explícitos y `data-etiqueta` para
 * conservar la semántica cuando el CSS apila las filas en móvil.
 * No contienen lógica de datos ni decisiones de estilo.
 */

import { escaparHtml } from '../escapar.js';

function atributoClase(clase) {
  return clase ? ` class="${escaparHtml(clase)}"` : '';
}

function atributoColumnas(columnas) {
  return columnas > 1 ? ` colspan="${columnas}"` : '';
}

/**
 * Abre y cierra una tabla con `role="table"` y `caption` solo para lectores.
 * @param {{ clase?: string, etiqueta?: string, caption?: string, contenido?: string }} opciones
 *   `contenido` es el HTML de los grupos (`cabecera`, `cuerpo`, `pie`) ya armado.
 */
export function tabla({
  clase = '',
  etiqueta = '',
  caption = '',
  contenido = '',
}) {
  const clases = `tabla${clase ? ` ${clase}` : ''}`;
  const aria = etiqueta ? ` aria-label="${escaparHtml(etiqueta)}"` : '';
  const titulo = caption ? `<caption class="solo-lectores">${escaparHtml(caption)}</caption>` : '';

  return `<table${atributoClase(clases)} role="table"${aria}>
    ${titulo}
    ${contenido}
  </table>`;
}

/**
 * Agrupa filas en `thead`, `tbody` o `tfoot` con `role="rowgroup"`.
 * @param {'cabecera'|'cuerpo'|'pie'} tipo
 * @param {string} contenido Filas ya armadas.
 */
export function grupo(tipo, contenido) {
  const etiquetas = {
    cabecera: 'thead',
    cuerpo: 'tbody',
    pie: 'tfoot',
  };
  const etiqueta = etiquetas[tipo];
  if (!etiqueta) throw new Error(`Grupo de tabla desconocido: ${tipo}`);
  return `<${etiqueta} role="rowgroup">${contenido}</${etiqueta}>`;
}

/** Fila de tabla con `role="row"`. */
export function fila(contenido, { clase = '' } = {}) {
  return `<tr role="row"${atributoClase(clase)}>${contenido}</tr>`;
}

/** Encabezado de columna con `scope="col"` y `role="columnheader"`. */
export function thColumna(texto, { clase = '', columnas = 0 } = {}) {
  return `<th scope="col" role="columnheader"${atributoClase(clase)}${atributoColumnas(columnas)}>${escaparHtml(texto)}</th>`;
}

/**
 * Encabezado de fila con `scope="row"` y `role="rowheader"`.
 * @param {string} html Contenido ya escapado por quien arma la fila.
 */
export function thFila(html, { clase = '', columnas = 0 } = {}) {
  return `<th scope="row" role="rowheader"${atributoClase(clase)}${atributoColumnas(columnas)}>${html}</th>`;
}

/**
 * Celda con `role="cell"` y la etiqueta de su columna para el modo apilado.
 * @param {string} html Contenido ya escapado por quien arma la fila.
 * @param {{ etiqueta?: string, clase?: string, columnas?: number }} opciones
 */
export function td(html, { etiqueta = '', clase = '', columnas = 0 } = {}) {
  const dato = etiqueta ? ` data-etiqueta="${escaparHtml(etiqueta)}"` : '';
  return `<td role="cell"${dato}${atributoClase(clase)}${atributoColumnas(columnas)}>${html}</td>`;
}

/** Fila de tabla vacía con el mensaje visible y el ancho de la tabla. */
export function filaVacia(texto, { columnas = 1, etiqueta = '' } = {}) {
  return fila(td(escaparHtml(texto), {
    etiqueta,
    clase: 'tabla__vacia',
    columnas,
  }));
}
