/**
 * Eventos de ingresos e inversión: modal de ingreso (recurrente/extra),
 * confirmación de borrado con Deshacer, panel de inversión del mes y regla global.
 * Delegación sobre `document`; solo leen el DOM y llaman acciones de app.js.
 */

import {
  abrirModalIngreso,
  actualizarInvertidoMes,
  actualizarValorReglaMes,
  cancelarConfirmarBorradoIngreso,
  cerrarModalIngreso,
  confirmarEliminarIngreso,
  deshacerEliminar,
  establecerTipoReglaMes,
  guardarIngreso,
  guardarReglaInversionGlobal,
  obtenerEstado,
  pedirConfirmarBorradoIngreso,
} from '../app.js';

const ACCIONES = {
  'abrir-nuevo-ingreso': (objetivo) => abrirModalIngreso({
    modo: 'crear',
    clase: objetivo.dataset.clase === 'recurrente' ? 'recurrente' : 'extra',
  }),
  'abrir-editar-ingreso': (objetivo) => abrirModalIngreso({
    modo: 'editar',
    clase: objetivo.dataset.clase === 'recurrente' ? 'recurrente' : 'extra',
    id: objetivo.dataset.id,
  }),
  'cerrar-modal-ingreso': () => cerrarModalIngreso(),
  'pedir-confirmar-borrado-ingreso': (objetivo) => pedirConfirmarBorradoIngreso(
    objetivo.dataset.clase,
    objetivo.dataset.id,
  ),
  'cancelar-confirmar-borrado-ingreso': () => cancelarConfirmarBorradoIngreso(),
  'confirmar-eliminar-ingreso': (objetivo) => confirmarEliminarIngreso(
    objetivo.dataset.clase,
    objetivo.dataset.id,
  ),
  'deshacer-eliminar-ingreso': () => deshacerEliminar(),
};

function manejarClic(evento) {
  if (evento.target?.id === 'modal-ingreso') {
    cerrarModalIngreso();
    return;
  }

  const objetivo = evento.target.closest?.('[data-accion]');
  if (!objetivo) return;

  const accion = ACCIONES[objetivo.dataset.accion];
  if (accion) accion(objetivo);
}

function manejarEnvioIngreso(formulario) {
  const tasas = {};
  for (const campo of formulario.querySelectorAll('[data-tasa-codigo]')) {
    tasas[campo.dataset.tasaCodigo] = campo.value;
  }

  const guardado = guardarIngreso({
    fecha: formulario.querySelector('#ingreso-fecha')?.value ?? '',
    nombre: formulario.querySelector('#ingreso-nombre')?.value ?? '',
    descripcion: formulario.querySelector('#ingreso-descripcion')?.value ?? '',
    monto: formulario.querySelector('#ingreso-monto')?.value ?? '',
    moneda: formulario.querySelector('#ingreso-moneda')?.value ?? '',
    tasas,
  });

  if (guardado) {
    document.querySelector('[data-accion="abrir-nuevo-ingreso"]')?.focus({ preventScroll: true });
  }
}

function manejarEnvioReglaGlobal(formulario) {
  const tipo = formulario.querySelector('#regla-global-tipo')?.value ?? '';
  const valor = formulario.querySelector('#regla-global-valor')?.value ?? '';
  const guardado = guardarReglaInversionGlobal(tipo, valor);
  if (guardado) {
    document.getElementById('regla-global-valor')?.focus({ preventScroll: true });
  }
}

function manejarEnvio(evento) {
  const formulario = evento.target;
  if (!formulario) return;

  if (formulario.id === 'form-ingreso') {
    evento.preventDefault();
    manejarEnvioIngreso(formulario);
    return;
  }

  if (formulario.id === 'form-regla-global') {
    evento.preventDefault();
    manejarEnvioReglaGlobal(formulario);
  }
}

function alternarCotizacionesIngreso(selectMoneda) {
  const conjunto = selectMoneda.closest('#form-ingreso')?.querySelector('#cotizaciones-ingreso');
  if (!conjunto) return;

  const opcion = selectMoneda.selectedOptions[0];
  const monedaBase = obtenerEstado()?.datos.ajustes.monedaBase ?? '';
  const esBase = opcion?.dataset.base === 'si' || selectMoneda.value === monedaBase;
  conjunto.hidden = esBase;
}

function manejarCambio(evento) {
  const objetivo = evento.target;
  if (!objetivo) return;

  if (objetivo.id === 'ingreso-moneda') {
    alternarCotizacionesIngreso(objetivo);
    return;
  }

  if (objetivo.matches('[data-regla-mes-modo]')) {
    establecerTipoReglaMes(objetivo.value);
    const campoValor = document.getElementById('regla-mes-valor');
    if (campoValor && !campoValor.disabled) campoValor.focus({ preventScroll: true });
    return;
  }

  if (objetivo.matches('[data-regla-mes-valor]')) {
    actualizarValorReglaMes(objetivo.value);
    document.getElementById('regla-mes-valor')?.focus({ preventScroll: true });
    return;
  }

  if (objetivo.matches('[data-invertido-mes]')) {
    actualizarInvertidoMes(objetivo.value);
    document.getElementById('invertido-mes')?.focus({ preventScroll: true });
    return;
  }

  if (objetivo.id === 'regla-global-tipo') {
    const unidad = document.getElementById('regla-global-unidad');
    if (unidad) {
      const monedaBase = obtenerEstado()?.datos.ajustes.monedaBase ?? '';
      unidad.textContent = objetivo.value === 'fijo' ? `(${monedaBase})` : '(%)';
    }
  }
}

function manejarTecla(evento) {
  if (evento.key !== 'Enter') return;

  const objetivo = evento.target;
  if (!objetivo?.matches?.('[data-regla-mes-valor], [data-invertido-mes]')) return;

  evento.preventDefault();
  objetivo.blur();
}

function manejarCancelarModal(evento) {
  if (evento.target?.id !== 'modal-ingreso') return;

  evento.preventDefault();
  cerrarModalIngreso();
}

/** Activa la delegación de eventos de ingresos e inversión. */
export function activarIngresos() {
  document.addEventListener('click', manejarClic);
  document.addEventListener('submit', manejarEnvio);
  document.addEventListener('change', manejarCambio);
  document.addEventListener('keydown', manejarTecla);
  document.addEventListener('cancel', manejarCancelarModal, true);
}
