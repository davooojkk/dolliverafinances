import { actualizarGrafico } from "../dashboard/renderDashboards.js";

const menuVistas = document.querySelector('.menu-vistas');

/**
 * Muestra solo la vista indicada.
 * @param {string} nombreVista - Valor de data-vista (gastos, dashboards, ajustes).
 * @returns {void}
 * Objetivo: alternar la clase visible de las vistas.
 */
function mostrarVista(nombreVista) {
  const vistas = document.querySelectorAll('#vista-gastos, #vista-dashboards, #vista-ajustes');
  const idVista = `vista-${nombreVista}`;

  for (const vista of vistas) {
    vista.classList.toggle('visible', vista.id === idVista);
  }
}

/**
 * Maneja el click del menú de vistas.
 * @param {MouseEvent} event - Click sobre el menú.
 * @returns {void}
 * Objetivo: cambiar de vista y refrescar el dashboard al mostrarlo.
 */
function manejarClickVista(event) {
  const boton = event.target.closest('[data-vista]');
  if (!boton) { return; }

  const nombreVista = boton.dataset.vista;
  mostrarVista(nombreVista);

  if (nombreVista === 'dashboards') { actualizarGrafico(); }
}

/**
 * Activa la navegación entre las vistas gastos, dashboards y ajustes.
 * @returns {void}
 * Objetivo: conectar el menú con el cambio de vista.
 */
export function initVistas() {
  menuVistas.addEventListener('click', manejarClickVista);
}
