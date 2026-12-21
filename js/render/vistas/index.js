/**
 * Despacho de vistas: elige el renderizador según la vista activa.
 */

import { renderVistaAjustes } from './ajustes.js';
import { renderVistaFijos } from './fijos.js';
import { renderVistaGastos } from './gastos.js';
import { renderVistaHistorial } from './historial.js';
import { renderVistaIngresos } from './ingresos.js';
import { renderVistaMes } from './mes.js';

const RENDERIZADORES = {
  mes: renderVistaMes,
  gastos: renderVistaGastos,
  ingresos: renderVistaIngresos,
  fijos: renderVistaFijos,
  historial: renderVistaHistorial,
  ajustes: renderVistaAjustes,
};

/** Pinta la vista activa dentro del contenedor principal. */
export function renderVista(estado) {
  const contenedor = document.getElementById('contenido');
  if (!contenedor) return;

  const renderizar = RENDERIZADORES[estado.ui.vista] ?? renderVistaMes;
  contenedor.dataset.vista = estado.ui.vista;
  renderizar(contenedor, estado);
}
