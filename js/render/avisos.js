/**
 * Aviso temporal (notificaciones y futuro «Deshacer»).
 * Región `aria-live` definida en index.html.
 */

import { escaparHtml } from './escapar.js';
import { icono } from './iconos.js';

/** Pinta o limpia el aviso visible. */
export function renderAviso(aviso) {
  const contenedor = document.getElementById('avisos');
  if (!contenedor) return;

  if (!aviso) {
    contenedor.replaceChildren();
    return;
  }

  const accion = aviso.accion
    ? `<button type="button" class="boton boton--secundario boton--sm" data-accion="${escaparHtml(aviso.accion.accion)}">${escaparHtml(aviso.accion.etiqueta)}</button>`
    : '';

  contenedor.innerHTML = `
    <div class="aviso aviso--${escaparHtml(aviso.tipo)}">
      <p class="aviso__texto">${escaparHtml(aviso.mensaje)}</p>
      ${accion}
      <button type="button" class="aviso__cerrar" data-accion="descartar-aviso" aria-label="Cerrar aviso">
        ${icono('cerrar')}
      </button>
    </div>`;
}
