/**
 * Eventos de navegación: cambio de vista, selector de mes, Historial y avisos.
 * Delegación sobre `document`; lee el DOM, gestiona foco/estado transitorio
 * de controles y llama acciones de app.js.
 */

import {
  abrirMesHistorial,
  cambiarAnioHistorial,
  cambiarMes,
  cambiarVista,
  descartarAviso,
  obtenerEstado,
} from '../app.js';

function abrirMesDesdeHistorial(clave) {
  if (!abrirMesHistorial(clave)) return;
  document.getElementById('contenido')?.focus({ preventScroll: true });
}

const ACCIONES = {
  'cambiar-vista': (objetivo) => cambiarVista(objetivo.dataset.vista),
  'abrir-mes-historial': (objetivo) => abrirMesDesdeHistorial(objetivo.dataset.clave),
  'descartar-aviso': () => descartarAviso(),
};

function manejarClic(evento) {
  const objetivo = evento.target.closest?.('[data-accion]');
  if (objetivo) {
    const accion = ACCIONES[objetivo.dataset.accion];
    if (accion) {
      accion(objetivo);
      return;
    }
  }

  const fila = evento.target.closest?.('tr[data-fila-historial]');
  if (fila) abrirMesDesdeHistorial(fila.dataset.clave);
}

function manejarCambio(evento) {
  const campo = evento.target.closest?.('[data-campo]');
  if (!campo) return;

  if (campo.dataset.campo === 'mes') {
    if (campo.value) {
      cambiarMes(campo.value);
    } else {
      campo.value = obtenerEstado()?.ui.mes ?? '';
    }
    return;
  }

  if (campo.dataset.campo === 'anio-historial') {
    cambiarAnioHistorial(campo.value);
  }
}

/** Activa la delegación de eventos de navegación. */
export function activarNavegacion() {
  document.addEventListener('click', manejarClic);
  document.addEventListener('change', manejarCambio);
}
