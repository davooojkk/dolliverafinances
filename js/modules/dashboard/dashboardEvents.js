import {
    renderTotalGastos,
    renderTotalMoneda,
    renderGraficoPeriodo
} from "./renderDashboards.js";
import {
    calcularGastosPeriodo,
    calcularTotalesGrafico,
    calcularTotalMonedas,
    convertirUSD
} from "./calculos.js";
import { obtenerGastos } from "../gastos/gastos.js";

const dashboardTotalMoneda = document.querySelector('#formulario-gastos-moneda');
const monedasValidas = dashboardTotalMoneda.querySelector('#monedas');

/**
 * Registra el cambio de moneda del dashboard.
 * @returns {void}
 * Objetivo: actualizar el total al elegir otra moneda.
 */
export function initEventosDashboard() {
    monedasValidas.addEventListener('change', actualizarTotalMonedas);
}

/**
 * Recalcula y pinta el total de la moneda seleccionada.
 * @returns {void}
 * Objetivo: mantener sincronizado el total por moneda.
 */
export function actualizarTotalMonedas() {
    const moneda = monedasValidas.value;
    renderTotalMoneda(calcularTotalMonedas(obtenerGastos(), moneda), moneda);
}

/**
 * Marca un botón de periodo como activo.
 * @param {HTMLButtonElement} boton - Botón seleccionado.
 * @param {NodeListOf<HTMLButtonElement>} botones - Botones del filtro.
 * @returns {void}
 * Objetivo: reflejar visualmente el periodo elegido.
 */
function activarBotonPeriodo(boton, botones) {
    botones.forEach((b) => { b.classList.remove('activo'); });
    boton.classList.add('activo');
}

/**
 * Activa los botones de filtro por periodo (1, 3, 6 meses).
 * @returns {Function} Función que actualiza el periodo activo.
 * Objetivo: permitir filtrar totales y gráfico por rango temporal.
 */
export function initFiltroPeriodo() {
    const totalGastos = document.querySelector('#gastos-totales');
    const botones = document.querySelectorAll('#gastos-totales button');
    let periodo = 1;

    activarBotonPeriodo(botones[0], botones);

    /**
     * Selecciona el periodo del botón pulsado.
     * @param {MouseEvent} event - Click dentro del filtro.
     * @returns {void}
     * Objetivo: actualizar el estado activo y el dashboard.
     */
    function seleccionarPeriodo(event) {
        const boton = event.target.closest('button[data-periodo]');
        if (!boton) { return; }

        activarBotonPeriodo(boton, botones);
        periodo = Number(boton.dataset.periodo);
        actualizarPeriodo(periodo);
    }

    totalGastos.addEventListener('click', seleccionarPeriodo);

    return () => actualizarPeriodo(periodo);
}

/**
 * Actualiza el total del periodo seleccionado.
 * @param {number} periodo - Meses hacia atrás.
 * @returns {void}
 * Objetivo: renderizar solo el total sin mezclarlo con el gráfico.
 */
function actualizarTotalPeriodo(periodo) {
    renderTotalGastos(calcularGastosPeriodo(periodo, obtenerGastos()));
}

/**
 * Actualiza el gráfico del periodo seleccionado.
 * @param {number} periodo - Meses hacia atrás.
 * @returns {void}
 * Objetivo: renderizar solo el gráfico sin mezclarlo con el total.
 */
function actualizarGraficoPeriodo(periodo) {
    const datos = calcularTotalesGrafico(periodo, obtenerGastos(), convertirUSD);
    renderGraficoPeriodo(datos);
}

/**
 * Actualiza total y gráfico para un periodo.
 * @param {number} periodo - Meses hacia atrás.
 * @returns {void}
 * Objetivo: centralizar el refresco del dashboard por periodo.
 */
function actualizarPeriodo(periodo) {
    actualizarTotalPeriodo(periodo);
    actualizarGraficoPeriodo(periodo);
}
