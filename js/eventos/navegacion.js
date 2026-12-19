/**
 * Eventos de navegación: cambio de vista y selector de mes.
 * Delegación sobre `document`; solo leen datos y llaman acciones de app.js.
 */

import { cambiarMes, cambiarVista, descartarAviso, obtenerEstado } from '../app.js';

const ACCIONES = {
  'cambiar-vista': (objetivo) => cambiarVista(objetivo.dataset.vista),
  'descartar-aviso': () => descartarAviso(),
};

function manejarClic(evento) {
  const objetivo = evento.target.closest('[data-accion]');
  if (!objetivo) return;

  const accion = ACCIONES[objetivo.dataset.accion];
  if (accion) accion(objetivo);
}

function manejarCambio(evento) {
  const campo = evento.target.closest('[data-campo]');
  if (!campo || campo.dataset.campo !== 'mes') return;

  if (campo.value) {
    cambiarMes(campo.value);
  } else {
    campo.value = obtenerEstado()?.ui.mes ?? '';
  }
}

/** Activa la delegación de eventos de navegación. */
export function activarNavegacion() {
  document.addEventListener('click', manejarClic);
  document.addEventListener('change', manejarCambio);
}
