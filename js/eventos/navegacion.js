/**
 * Eventos de navegación: cambio de vista, selector de mes, Historial, hoja «Más» y avisos.
 * Delegación sobre `document`; lee el DOM, gestiona foco/estado transitorio
 * de controles y llama acciones de app.js.
 */

import {
  abrirMenuMas,
  abrirMesHistorial,
  cambiarAnioHistorial,
  cambiarMes,
  cambiarVista,
  cerrarMenuMas,
  descartarAviso,
  obtenerEstado,
} from '../app.js';

function abrirMesDesdeHistorial(clave) {
  if (!abrirMesHistorial(clave)) return;
  document.getElementById('contenido')?.focus({ preventScroll: true });
}

function cerrarMenuConFocoEnMas() {
  cerrarMenuMas();
  document.querySelector('[data-accion="abrir-mas"]')?.focus({ preventScroll: true });
}

function elegirVistaDesdeMenu(vista) {
  cambiarVista(vista);
  cerrarMenuMas();
  document.getElementById('contenido')?.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

const ACCIONES = {
  'cambiar-vista': (objetivo, evento) => {
    if (evento.target?.closest?.('#menu-mas')) {
      elegirVistaDesdeMenu(objetivo.dataset.vista);
      return;
    }
    cambiarVista(objetivo.dataset.vista);
  },
  'abrir-mes-historial': (objetivo) => abrirMesDesdeHistorial(objetivo.dataset.clave),
  'abrir-mas': () => abrirMenuMas(),
  'cerrar-mas': () => cerrarMenuConFocoEnMas(),
  'descartar-aviso': () => descartarAviso(),
};

function manejarClic(evento) {
  if (evento.target?.id === 'menu-mas') {
    cerrarMenuConFocoEnMas();
    return;
  }

  const objetivo = evento.target.closest?.('[data-accion]');
  if (objetivo) {
    const accion = ACCIONES[objetivo.dataset.accion];
    if (accion) {
      accion(objetivo, evento);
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

function manejarCancelar(evento) {
  if (evento.target?.id !== 'menu-mas') return;

  evento.preventDefault();
  cerrarMenuConFocoEnMas();
}

function vigilarEscritorio(consulta) {
  if (!consulta.matches) return;

  const estado = obtenerEstado();
  if (!estado?.ui.masAbierto) return;

  const dialogo = document.getElementById('menu-mas');
  const focoDentro = Boolean(dialogo?.contains(document.activeElement));
  cerrarMenuMas();
  if (focoDentro) document.getElementById('contenido')?.focus({ preventScroll: true });
}

/** Activa la delegación de eventos de navegación. */
export function activarNavegacion() {
  document.addEventListener('click', manejarClic);
  document.addEventListener('change', manejarCambio);
  document.addEventListener('cancel', manejarCancelar, true);

  const escritorio = window.matchMedia('(min-width: 960px)');
  escritorio.addEventListener('change', () => vigilarEscritorio(escritorio));
}
