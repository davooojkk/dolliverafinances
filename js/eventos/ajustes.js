/**
 * Eventos de Ajustes: tema, monedas, categorías, plantillas, presupuestos base,
 * cotizaciones, backup/CSV y borrado total.
 * Delegación sobre `document`; lee el DOM, gestiona foco/estado transitorio
 * de controles y llama acciones de app.js.
 */

import {
  abrirModalBorrarTodo,
  abrirModalPlantilla,
  actualizarColorCategoria,
  actualizarCotizaciones,
  actualizarPresupuestoBase,
  agregarMoneda,
  alternarArchivadaCategoria,
  alternarMoneda,
  cancelarConfirmarBorradoCategoria,
  cancelarConfirmarBorradoPlantilla,
  cambiarMonedaBase,
  cambiarTema,
  cerrarModalBorrarTodo,
  cerrarModalPlantilla,
  confirmarBorrarTodo,
  confirmarEliminarCategoria,
  confirmarEliminarPlantilla,
  crearCategoria,
  exportarBackupJson,
  exportarCsvGastos,
  guardarPlantillaFijo,
  guardarPlantillaIngreso,
  importarBackupJson,
  moverCategoria,
  pedirConfirmarBorradoCategoria,
  pedirConfirmarBorradoPlantilla,
  renombrarCategoria,
} from '../app.js';

const ACCIONES = {
  'cambiar-tema': (objetivo) => cambiarTema(objetivo.dataset.tema),
  'actualizar-cotizaciones': () => actualizarCotizaciones({ manual: true }),
  'alternar-moneda': (objetivo) => alternarMoneda(objetivo.dataset.codigo),
  'alternar-categoria-archivada': (objetivo) => alternarArchivadaCategoria(objetivo.dataset.id),
  'mover-categoria': (objetivo) => moverCategoria(objetivo.dataset.id, objetivo.dataset.direccion),
  'pedir-confirmar-borrado-categoria': (objetivo) => pedirConfirmarBorradoCategoria(objetivo.dataset.id),
  'cancelar-confirmar-borrado-categoria': () => cancelarConfirmarBorradoCategoria(),
  'confirmar-eliminar-categoria': (objetivo) => confirmarEliminarCategoria(objetivo.dataset.id),
  'abrir-nueva-plantilla': (objetivo) => abrirModalPlantilla({
    tipo: objetivo.dataset.tipo === 'fijo' ? 'fijo' : 'ingreso',
    modo: 'crear',
  }),
  'abrir-editar-plantilla': (objetivo) => abrirModalPlantilla({
    tipo: objetivo.dataset.tipo === 'fijo' ? 'fijo' : 'ingreso',
    modo: 'editar',
    id: objetivo.dataset.id,
  }),
  'cerrar-modal-plantilla': () => cerrarModalPlantilla(),
  'pedir-confirmar-borrado-plantilla': (objetivo) => pedirConfirmarBorradoPlantilla(
    objetivo.dataset.tipo,
    objetivo.dataset.id,
  ),
  'cancelar-confirmar-borrado-plantilla': () => cancelarConfirmarBorradoPlantilla(),
  'confirmar-eliminar-plantilla': (objetivo) => confirmarEliminarPlantilla(
    objetivo.dataset.tipo,
    objetivo.dataset.id,
  ),
  'exportar-backup': () => exportarBackupJson(),
  'exportar-csv': () => exportarCsvGastos(),
  'elegir-backup': () => document.getElementById('backup-archivo')?.click(),
  'abrir-modal-borrar-todo': () => abrirModalBorrarTodo(),
  'cerrar-modal-borrar-todo': () => cerrarModalBorrarTodo(),
};

function manejarClic(evento) {
  if (evento.target?.id === 'modal-plantilla') {
    cerrarModalPlantilla();
    return;
  }
  if (evento.target?.id === 'modal-borrar-todo') {
    cerrarModalBorrarTodo();
    return;
  }

  const objetivo = evento.target.closest?.('[data-accion]');
  if (!objetivo) return;

  const accion = ACCIONES[objetivo.dataset.accion];
  if (accion) accion(objetivo);
}

function manejarEnvio(evento) {
  const formulario = evento.target;
  if (!formulario?.id) return;

  if (formulario.id === 'form-agregar-moneda') {
    evento.preventDefault();
    const codigo = formulario.querySelector('#moneda-agregar')?.value ?? '';
    if (agregarMoneda(codigo)) {
      document.getElementById('moneda-agregar')?.focus({ preventScroll: true });
    }
    return;
  }

  if (formulario.id === 'form-nueva-categoria') {
    evento.preventDefault();
    const nombre = formulario.querySelector('#categoria-nueva-nombre')?.value ?? '';
    const color = formulario.querySelector('#categoria-nueva-color')?.value ?? '';
    if (crearCategoria(nombre, color)) {
      document.getElementById('categoria-nueva-nombre')?.focus({ preventScroll: true });
    }
    return;
  }

  if (formulario.id === 'form-plantilla') {
    evento.preventDefault();
    const tipo = formulario.dataset.tipo === 'fijo' ? 'fijo' : 'ingreso';
    const campos = {
      nombre: formulario.querySelector('#plantilla-nombre')?.value ?? '',
      monto: formulario.querySelector('#plantilla-monto')?.value ?? '',
      moneda: formulario.querySelector('#plantilla-moneda')?.value ?? '',
    };
    const guardado = tipo === 'fijo'
      ? guardarPlantillaFijo(campos)
      : guardarPlantillaIngreso(campos);

    if (guardado) {
      document
        .querySelector(`[data-accion="abrir-nueva-plantilla"][data-tipo="${tipo}"]`)
        ?.focus({ preventScroll: true });
    }
    return;
  }

  if (formulario.id === 'form-borrar-todo') {
    evento.preventDefault();
    const texto = formulario.querySelector('#borrar-todo-confirmacion')?.value ?? '';
    if (confirmarBorrarTodo(texto)) {
      document.getElementById('contenido')?.focus({ preventScroll: true });
    }
  }
}

async function importarArchivoBackup(input) {
  const archivo = input.files?.[0];
  if (!archivo) return;

  try {
    const texto = await archivo.text();
    importarBackupJson(texto);
  } catch {
    importarBackupJson('');
  } finally {
    input.value = '';
    document.querySelector('[data-accion="elegir-backup"]')?.focus({ preventScroll: true });
  }
}

function manejarCambio(evento) {
  const objetivo = evento.target;
  if (!objetivo) return;

  if (objetivo.id === 'backup-archivo') {
    importarArchivoBackup(objetivo);
    return;
  }

  if (objetivo.id === 'ajuste-moneda-base') {
    cambiarMonedaBase(objetivo.value);
    return;
  }

  if (objetivo.matches?.('[data-categoria-nombre]')) {
    renombrarCategoria(objetivo.dataset.categoriaNombre, objetivo.value);
    return;
  }

  if (objetivo.matches?.('[data-categoria-color]')) {
    actualizarColorCategoria(objetivo.dataset.categoriaColor, objetivo.value);
    return;
  }

  if (objetivo.matches?.('[data-presupuesto-base]')) {
    actualizarPresupuestoBase(objetivo.dataset.presupuestoBase, objetivo.value);
  }
}

function manejarTecla(evento) {
  if (evento.key !== 'Enter') return;

  const objetivo = evento.target;
  if (!objetivo?.matches?.('[data-categoria-nombre], [data-presupuesto-base]')) return;

  evento.preventDefault();
  objetivo.blur();
}

function manejarCancelarDialogo(evento) {
  const id = evento.target?.id;
  if (id === 'modal-plantilla') {
    evento.preventDefault();
    cerrarModalPlantilla();
  } else if (id === 'modal-borrar-todo') {
    evento.preventDefault();
    cerrarModalBorrarTodo();
  }
}

/** Activa la delegación de eventos de la vista Ajustes. */
export function activarAjustes() {
  document.addEventListener('click', manejarClic);
  document.addEventListener('submit', manejarEnvio);
  document.addEventListener('change', manejarCambio);
  document.addEventListener('keydown', manejarTecla);
  document.addEventListener('cancel', manejarCancelarDialogo, true);
}
