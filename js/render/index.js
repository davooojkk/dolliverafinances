/**
 * Punto de entrada del render: único dueño de escribir el DOM.
 * Aplica el tema del estado y pinta cabecera, vista activa, modales y avisos.
 */

import { renderAviso } from './avisos.js';
import { renderModalBorrarTodo } from './componentes/modal-borrar-todo.js';
import { renderModalEliminarMes } from './componentes/modal-eliminar-mes.js';
import { renderModalFijo } from './componentes/modal-fijo.js';
import { renderModalGasto } from './componentes/modal-gasto.js';
import { renderModalIngreso } from './componentes/modal-ingreso.js';
import { renderModalPlantilla } from './componentes/modal-plantilla.js';
import { renderMenuMas } from './componentes/menu-mas.js';
import { renderShell } from './shell.js';
import { renderVista } from './vistas/index.js';

/** Pinta la interfaz completa a partir del estado recibido. */
export function render(estado) {
  if (!estado) return;

  document.documentElement.dataset.tema = estado.datos.ajustes.tema;
  renderShell(estado);
  renderVista(estado);
  renderModalGasto(estado);
  renderModalIngreso(estado);
  renderModalFijo(estado);
  renderModalPlantilla(estado);
  renderModalEliminarMes(estado);
  renderModalBorrarTodo(estado);
  renderMenuMas(estado);
  renderAviso(estado.ui.aviso);
}
