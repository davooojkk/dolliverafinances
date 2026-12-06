import { agregarGastos } from "../gastos/gastos.js";
import { actualizarVistasGastos } from "../gastos/gastosVista.js";
import { obtenerDatosFormulario } from "./formUtils.js";

const formulario = document.querySelector('#gastos-form');
const mensajeError = document.querySelector('#mensaje-error');

/**
 * Muestra u oculta el mensaje de error del alta.
 * @param {boolean} mostrar - true para mostrar el error.
 * @returns {void}
 * Objetivo: separar el estado visual del mensaje de la lógica de alta.
 */
function mostrarMensajeError(mostrar) {
    mensajeError.classList.toggle('error', mostrar);
}

/**
 * Procesa el alta de un gasto desde el formulario principal.
 * @param {SubmitEvent} event - Evento submit del formulario.
 * @returns {void}
 * Objetivo: validar, guardar y refrescar las vistas afectadas.
 */
function submitFormulario(event) {
    event.preventDefault();
    const nuevoGasto = obtenerDatosFormulario(formulario);
    const gastoAgregado = agregarGastos(nuevoGasto);

    mostrarMensajeError(!gastoAgregado);

    if (gastoAgregado) {
        actualizarVistasGastos();
    }
}

/**
 * Registra el listener de submit del formulario de alta.
 * @returns {void}
 * Objetivo: conectar el formulario con la lógica de creación.
 */
export function initSubmitFormulario() {
    formulario.addEventListener('submit', submitFormulario);
}
