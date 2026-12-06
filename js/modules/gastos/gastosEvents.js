import { eliminarGastos, editarGastos, obtenerGastos } from "./gastos.js";
import { actualizarVistasGastos } from "./gastosVista.js";
import { obtenerDatosFormulario } from "../formulario/formUtils.js";

/**
 * Maneja los clicks delegados de la lista de gastos.
 * @param {MouseEvent} event - Click dentro de la lista.
 * @returns {void}
 * Objetivo: dirigir la acción a eliminar o editar según el botón pulsado.
 */
function manejarClickGasto(event) {
  const boton = event.target.closest('.eliminar, .editar');
  if (!boton) { return; }

  if (boton.matches('.eliminar')) {
    manejarEliminacion(boton.dataset.id);
    return;
  }

  if (boton.matches('.editar')) {
    manejarEdicion(boton.dataset.id);
  }
}

/**
 * Registra la delegación de clicks de eliminar/editar en la lista.
 * @returns {void}
 * Objetivo: manejar acciones de gastos con un solo listener.
 */
export function initEventosGastos() {
  const gastosList = document.querySelector(".gastos-list");
  gastosList.addEventListener("click", manejarClickGasto);
}

/**
 * Elimina un gasto y refresca las vistas afectadas.
 * @param {string} id - Id del gasto.
 * @returns {void}
 * Objetivo: borrar un gasto y mantener la UI sincronizada.
 */
function manejarEliminacion(id) {
  if (eliminarGastos(id)) {
    actualizarVistasGastos();
  } else {
    window.alert("No hemos conseguido eliminar el gasto!");
  }
}

/**
 * Busca un gasto por su id.
 * @param {string} id - Id del gasto.
 * @returns {Object|undefined} Gasto encontrado o undefined.
 * Objetivo: aislar la búsqueda de datos de la apertura del formulario.
 */
function buscarGastoPorId(id) {
  return obtenerGastos().find((gasto) => String(gasto.id) === String(id));
}

/**
 * Abre el formulario de edición con los datos de un gasto.
 * @param {Object} gasto - Gasto a editar.
 * @returns {void}
 * Objetivo: precargar el formulario sin mezclar la búsqueda de datos.
 */
function abrirFormularioEdicion(gasto) {
  const formularioEditar = document.querySelector("#form-editar");
  formularioEditar.classList.add("editando");
  formularioEditar.dataset.id = gasto.id;

  Object.entries(gasto).forEach(([clave, valor]) => {
    const campo = formularioEditar.elements.namedItem(clave);
    if (campo) { campo.value = valor; }
  });
}

/**
 * Carga un gasto en el formulario de edición.
 * @param {string} id - Id del gasto a editar.
 * @returns {void}
 * Objetivo: buscar el gasto y abrir el formulario de edición.
 */
function manejarEdicion(id) {
  const gastoSeleccionado = buscarGastoPorId(id);
  if (gastoSeleccionado === undefined) { return; }

  abrirFormularioEdicion(gastoSeleccionado);
}

/**
 * Procesa el submit del formulario de edición.
 * @param {SubmitEvent} event - Evento submit del formulario.
 * @returns {void}
 * Objetivo: validar y guardar los cambios, refrescando la UI o avisando del fallo.
 */
function submitEdicion(event) {
  event.preventDefault();
  const formularioEditar = event.currentTarget;
  const edicion = editarGastos(
    String(formularioEditar.dataset.id),
    obtenerDatosFormulario(formularioEditar)
  );

  if (edicion) {
    actualizarVistasGastos();
    formularioEditar.classList.remove('editando');
    delete formularioEditar.dataset.id;
  } else {
    window.alert('Los cambios no fueron finalizados! Intente nuevamente...');
  }
}

/**
 * Registra el submit del formulario de edición.
 * @returns {void}
 * Objetivo: conectar el formulario con la lógica de edición.
 */
export function initSubmitEdicion() {
  const formularioEditar = document.querySelector("#form-editar");
  formularioEditar.addEventListener('submit', submitEdicion);
}
