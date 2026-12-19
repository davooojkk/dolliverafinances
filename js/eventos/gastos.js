/**
 * Eventos de gastos y presupuestos: modal de alta/edición, filtros, orden,
 * presupuesto por categoría, borrado con confirmación/Deshacer e impresión.
 * Delegación sobre `document`; solo leen el DOM y llaman acciones de app.js.
 */

import {
  abrirModalEliminarMes,
  abrirModalGasto,
  actualizarFiltrosGastos,
  actualizarPresupuesto,
  cancelarConfirmarBorrado,
  cerrarModalEliminarMes,
  cerrarModalGasto,
  confirmarEliminarGasto,
  confirmarEliminarMes,
  deshacerEliminar,
  guardarGasto,
  obtenerEstado,
  pedirConfirmarBorrado,
} from '../app.js';

const ACCIONES = {
  'abrir-nuevo-gasto': () => abrirModalGasto({ modo: 'crear' }),
  'abrir-editar-gasto': (objetivo) => abrirModalGasto({ modo: 'editar', id: objetivo.dataset.id }),
  'pedir-confirmar-borrado': (objetivo) => pedirConfirmarBorrado(objetivo.dataset.id),
  'cancelar-confirmar-borrado': () => cancelarConfirmarBorrado(),
  'confirmar-eliminar-gasto': (objetivo) => confirmarEliminarGasto(objetivo.dataset.id),
  'cerrar-modal-gasto': () => cerrarModalGasto(),
  'deshacer-eliminar-gasto': () => deshacerEliminar(),
  'imprimir-mes': () => window.print(),
  'abrir-modal-eliminar-mes': () => abrirModalEliminarMes(),
  'cerrar-modal-eliminar-mes': () => cerrarModalEliminarMes(),
};

function manejarClic(evento) {
  if (evento.target?.id === 'modal-gasto') {
    cerrarModalGasto();
    return;
  }
  if (evento.target?.id === 'modal-eliminar-mes') {
    cerrarModalEliminarMes();
    return;
  }

  const objetivo = evento.target.closest?.('[data-accion]');
  if (!objetivo) return;

  const accion = ACCIONES[objetivo.dataset.accion];
  if (accion) accion(objetivo);
}

function manejarEnvio(evento) {
  const formulario = evento.target;
  if (!formulario) return;

  if (formulario.id === 'form-eliminar-mes') {
    evento.preventDefault();
    const texto = formulario.querySelector('#eliminar-mes-confirmacion')?.value ?? '';
    if (confirmarEliminarMes(texto)) {
      document.getElementById('contenido')?.focus({ preventScroll: true });
    }
    return;
  }

  if (formulario.id !== 'form-gasto') return;

  evento.preventDefault();

  const tasas = {};
  for (const campo of formulario.querySelectorAll('[data-tasa-codigo]')) {
    tasas[campo.dataset.tasaCodigo] = campo.value;
  }

  const guardado = guardarGasto({
    fecha: formulario.querySelector('#gasto-fecha')?.value ?? '',
    descripcion: formulario.querySelector('#gasto-descripcion')?.value ?? '',
    monto: formulario.querySelector('#gasto-monto')?.value ?? '',
    moneda: formulario.querySelector('#gasto-moneda')?.value ?? '',
    categoriaId: formulario.querySelector('#gasto-categoria')?.value ?? '',
    tasas,
  });

  if (guardado) {
    document.querySelector('[data-accion="abrir-nuevo-gasto"]')?.focus({ preventScroll: true });
  }
}

function alternarCotizaciones(selectMoneda) {
  const conjunto = selectMoneda.closest('#form-gasto')?.querySelector('#cotizaciones-gasto');
  if (!conjunto) return;

  const opcion = selectMoneda.selectedOptions[0];
  const monedaBase = obtenerEstado()?.datos.ajustes.monedaBase ?? '';
  const esBase = opcion?.dataset.base === 'si' || selectMoneda.value === monedaBase;
  conjunto.hidden = esBase;
}

function manejarCambio(evento) {
  const objetivo = evento.target;
  if (!objetivo) return;

  if (objetivo.id === 'gasto-moneda') {
    alternarCotizaciones(objetivo);
    return;
  }

  const filtro = objetivo.closest?.('select[data-filtro]');
  if (filtro) {
    actualizarFiltrosGastos({ [filtro.dataset.filtro]: filtro.value });
    return;
  }

  const campoPresupuesto = objetivo.closest?.('[data-presupuesto]');
  if (campoPresupuesto) {
    const categoriaId = campoPresupuesto.dataset.presupuesto;
    actualizarPresupuesto(categoriaId, campoPresupuesto.value);
    document
      .querySelector(`[data-presupuesto="${CSS.escape(categoriaId)}"]`)
      ?.focus({ preventScroll: true });
  }
}

function manejarEntrada(evento) {
  const objetivo = evento.target;
  if (!objetivo) return;

  const filtro = objetivo.closest?.('input[data-filtro]');
  if (filtro) actualizarFiltrosGastos({ [filtro.dataset.filtro]: filtro.value });
}

function manejarTecla(evento) {
  if (evento.key !== 'Enter') return;

  const campoPresupuesto = evento.target?.closest?.('[data-presupuesto]');
  if (!campoPresupuesto) return;

  evento.preventDefault();
  campoPresupuesto.blur();
}

function manejarCancelarModal(evento) {
  if (evento.target?.id === 'modal-eliminar-mes') {
    evento.preventDefault();
    cerrarModalEliminarMes();
    return;
  }
  if (evento.target?.id !== 'modal-gasto') return;

  evento.preventDefault();
  cerrarModalGasto();
}

/** Activa la delegación de eventos de gastos, filtros y presupuestos. */
export function activarGastos() {
  document.addEventListener('click', manejarClic);
  document.addEventListener('submit', manejarEnvio);
  document.addEventListener('change', manejarCambio);
  document.addEventListener('input', manejarEntrada);
  document.addEventListener('keydown', manejarTecla);
  document.addEventListener('cancel', manejarCancelarModal, true);
}
