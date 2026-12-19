/**
 * Punto de entrada del render: único dueño de escribir el DOM.
 * Aplica el tema del estado y pinta cabecera, vista activa y avisos.
 */

import { renderAviso } from './avisos.js';
import { renderModalGasto } from './componentes/modal-gasto.js';
import { renderModalIngreso } from './componentes/modal-ingreso.js';
import { renderCabecera } from './shell.js';
import { renderVista } from './vistas/index.js';

/** Pinta la interfaz completa a partir del estado recibido. */
export function render(estado) {
  if (!estado) return;

  document.documentElement.dataset.tema = estado.datos.ajustes.tema;
  renderCabecera(estado);
  renderVista(estado);
  renderModalGasto(estado);
  renderModalIngreso(estado);
  renderAviso(estado.ui.aviso);
}
