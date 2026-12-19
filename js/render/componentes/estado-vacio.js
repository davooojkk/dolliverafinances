/**
 * Estado vacío reutilizable: icono, título, detalle, nota y acciones opcionales.
 */

import { escaparHtml } from '../escapar.js';
import { icono } from '../iconos.js';

/**
 * @param {{ icono?: string, titulo: string, detalle: string, nota?: string, acciones?: string }} opciones
 *   `acciones` es HTML ya construido por la vista (botones con `data-accion`).
 * @returns {string} HTML del estado vacío.
 */
export function estadoVacio({
  icono: nombreIcono = 'mes',
  titulo,
  detalle,
  nota = '',
  acciones = '',
}) {
  return `
    <div class="vacio">
      <span class="vacio__icono">${icono(nombreIcono)}</span>
      <h2 class="vacio__titulo">${escaparHtml(titulo)}</h2>
      <p class="vacio__detalle">${escaparHtml(detalle)}</p>
      ${nota ? `<p class="vacio__nota">${escaparHtml(nota)}</p>` : ''}
      ${acciones ? `<div class="vacio__acciones">${acciones}</div>` : ''}
    </div>`;
}
