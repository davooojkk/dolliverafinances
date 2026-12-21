/**
 * Eventos de gastos fijos: modal de alta/edición, borrado con confirmación/Deshacer,
 * estado pagado/impago, fecha de pago y pendientes de meses anteriores.
 * Delegación sobre `document`; lee el DOM, gestiona foco/estado transitorio
 * de controles y llama acciones de app.js.
 */

import {
  abrirModalFijo,
  actualizarFechaPagoFijo,
  actualizarFechaPagoPendiente,
  alternarPagoFijo,
  alternarPagoPendiente,
  cancelarConfirmarBorradoFijo,
  cerrarModalFijo,
  confirmarEliminarFijo,
  deshacerEliminar,
  guardarFijo,
  pedirConfirmarBorradoFijo,
} from '../app.js';

const ACCIONES = {
  'abrir-nuevo-fijo': () => abrirModalFijo({ modo: 'crear' }),
  'abrir-editar-fijo': (objetivo) => abrirModalFijo({ modo: 'editar', id: objetivo.dataset.id }),
  'cerrar-modal-fijo': () => cerrarModalFijo(),
  'pedir-confirmar-borrado-fijo': (objetivo) => pedirConfirmarBorradoFijo(objetivo.dataset.id),
  'cancelar-confirmar-borrado-fijo': () => cancelarConfirmarBorradoFijo(),
  'confirmar-eliminar-fijo': (objetivo) => confirmarEliminarFijo(objetivo.dataset.id),
  'deshacer-eliminar-fijo': () => deshacerEliminar(),
};

function manejarClic(evento) {
  if (evento.target?.id === 'modal-fijo') {
    cerrarModalFijo();
    return;
  }

  const objetivo = evento.target.closest?.('[data-accion]');
  if (!objetivo) return;

  const accion = ACCIONES[objetivo.dataset.accion];
  if (accion) accion(objetivo);
}

function manejarEnvio(evento) {
  const formulario = evento.target;
  if (!formulario || formulario.id !== 'form-fijo') return;

  evento.preventDefault();

  const guardado = guardarFijo({
    nombre: formulario.querySelector('#fijo-nombre')?.value ?? '',
    monto: formulario.querySelector('#fijo-monto')?.value ?? '',
  });

  if (guardado) {
    document.querySelector('[data-accion="abrir-nuevo-fijo"]')?.focus({ preventScroll: true });
  }
}

function manejarCambio(evento) {
  const objetivo = evento.target;
  if (!objetivo?.matches) return;

  const pagoFijo = objetivo.closest('[data-fijo-pagado]');
  if (pagoFijo) {
    alternarPagoFijo(pagoFijo.dataset.fijoPagado);
    return;
  }

  const fechaFijo = objetivo.closest('[data-fecha-pago-fijo]');
  if (fechaFijo) {
    actualizarFechaPagoFijo(fechaFijo.dataset.fechaPagoFijo, fechaFijo.value);
    return;
  }

  const pagoPendiente = objetivo.closest('[data-pendiente-pagado]');
  if (pagoPendiente) {
    alternarPagoPendiente(pagoPendiente.dataset.pendientePagado);
    return;
  }

  const fechaPendiente = objetivo.closest('[data-fecha-pago-pendiente]');
  if (fechaPendiente) {
    actualizarFechaPagoPendiente(fechaPendiente.dataset.fechaPagoPendiente, fechaPendiente.value);
  }
}

function manejarCancelarModal(evento) {
  if (evento.target?.id !== 'modal-fijo') return;

  evento.preventDefault();
  cerrarModalFijo();
}

/** Activa la delegación de eventos de gastos fijos y pendientes. */
export function activarFijos() {
  document.addEventListener('click', manejarClic);
  document.addEventListener('submit', manejarEnvio);
  document.addEventListener('change', manejarCambio);
  document.addEventListener('cancel', manejarCancelarModal, true);
}
