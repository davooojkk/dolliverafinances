import { obtenerGastos } from "../gastos/gastos.js";
import { obtenerCotizaciones } from "./cotizaciones.js";
import { prepararDatosGrafico } from "./calculos.js";

let instanciaGrafico = null;
let graficoPeriodo = null;

const coloresCategorias = {
    consumo: '#66758F',
    fastfood: '#F52236',
    'gasto fijo': '#00AEBB',
    insumos: '#397F9E',
    'salud-cuidado': '#318354',
    hogar: '#A36BA7',
    mascota: '#ED743A',
    transporte: '#873DBD'
};

/**
 * Pinta el total y la moneda seleccionada.
 * @param {number} total - Total calculado.
 * @param {string} moneda - Código o nombre de moneda.
 * @returns {void}
 * Objetivo: mostrar el total por moneda en el dashboard.
 */
export function renderTotalMoneda(total, moneda) {
    const totalMoneda = document.querySelector('#total-moneda');
    const monedaSeleccionada = document.querySelector('#moneda-seleccionada');
    totalMoneda.innerText = total;
    monedaSeleccionada.innerText = moneda;
};

/**
 * Alterna el estado vacío del gráfico de categorías.
 * @param {Object<string, number>|null} porcentajes - Porcentajes por categoría.
 * @returns {boolean} true si no hay datos para graficar.
 * Objetivo: separar el estado vacío del dibujo del gráfico.
 */
function actualizarEstadoVacioGraficoCategorias(porcentajes) {
    const canvas = document.querySelector('#grafico-categorias');
    const parrafo = document.querySelector('#grafico-gastos p');
    const sinGastos = !porcentajes || Object.keys(porcentajes).length === 0;

    parrafo.hidden = !sinGastos;
    canvas.style.display = sinGastos ? 'none' : 'block';

    return sinGastos;
}

/**
 * Dibuja o actualiza el gráfico de torta por categoría.
 * @param {Object<string, number>|null} porcentajes - Porcentajes por categoría.
 * @returns {void}
 * Objetivo: visualizar la distribución del gasto por categoría.
 */
export function renderGraficoCategorias(porcentajes) {
    if (actualizarEstadoVacioGraficoCategorias(porcentajes)) return;

    const canvas = document.querySelector('#grafico-categorias');
    const labels = Object.keys(porcentajes);
    const data = Object.values(porcentajes);

    const backgroundColores = labels.map((label) => {
        return coloresCategorias[label]
    });

    if (instanciaGrafico !== null) {
        instanciaGrafico.data.labels = labels;
        instanciaGrafico.data.datasets[0].data = data;
        instanciaGrafico.update();
        return;
    }

    instanciaGrafico = new Chart(canvas, {
        type: 'pie',
        data: {
            labels: labels,
            datasets: [{
                data: data,
                backgroundColor: backgroundColores,
                borderColor: '#171b1e',
                borderWidth: 0,
            }]
        },
        options: {
            maintainAspectRatio: false,
            animation: { duration: 250 },
            plugins: { legend: { labels: {
                color: '#c5cccb', font: { family: 'IBM Plex Mono', size: 10 },
                boxWidth: 10, boxHeight: 10, padding: 8
            } } }
        }
    });
    document.fonts.ready.then(() => instanciaGrafico.update('none'));
};

/**
 * Indica si el dashboard está visible.
 * @returns {boolean} true si la vista del dashboard está activa.
 * Objetivo: evitar cálculos y renders fuera de la vista.
 */
function dashboardEstaVisible() {
    return document.querySelector('#vista-dashboards').classList.contains('visible');
}

/**
 * Refresca el gráfico de categorías solo si el dashboard está visible.
 * @returns {void}
 * Objetivo: evitar cálculos y renders innecesarios fuera de la vista.
 */
export function actualizarGrafico() {
    if (!dashboardEstaVisible()) return;

    const porcentajes = prepararDatosGrafico(
        obtenerGastos(),
        obtenerCotizaciones()
    );

    if (porcentajes === null) return;

    renderGraficoCategorias(porcentajes);
}

/**
 * Pinta las cotizaciones y la hora de actualización.
 * @param {{BRL:string, UYU:string, fecha:Date}} cotizacionesActuales - Cotizaciones a mostrar.
 * @returns {void}
 * Objetivo: informar los tipos de cambio vigentes.
 */
export function renderCotizaciones(cotizacionesActuales) {
    const cotizacionSection = document.querySelector('#cotizacion-oficial');

    const cotizacionPesos = document.createElement('h2');
    const cotizacionReales = document.createElement('h2')
    const cotizacionFecha = document.createElement('span')

    cotizacionPesos.innerText = cotizacionesActuales.UYU;
    cotizacionReales.innerText = cotizacionesActuales.BRL;
    cotizacionFecha.innerText = cotizacionesActuales.fecha.toLocaleTimeString('es-UY');
    cotizacionSection.replaceChildren(cotizacionPesos, cotizacionReales, cotizacionFecha);
}

/**
 * Formatea el total del periodo para mostrarlo.
 * @param {number|null} resultado - Total en USD o null.
 * @returns {string} Texto listo para el DOM.
 * Objetivo: separar el formato del total de su escritura.
 */
function formatearTotalGastos(resultado) {
    if (resultado === null) {
        return 'Cotizaciones no disponibles';
    }

    if (typeof resultado === 'number') {
        return `$${resultado.toFixed(1)} USD`;
    }

    return `${resultado}`;
}

/**
 * Pinta el total del periodo o el aviso de cotizaciones no disponibles.
 * @param {number|null} resultado - Total en USD o null.
 * @returns {void}
 * Objetivo: comunicar el total filtrado y los errores de cotización.
 */
export function renderTotalGastos(resultado) {
    const totalHTML = document.querySelector('#total-gastos-usd');
    totalHTML.innerText = formatearTotalGastos(resultado);
}

/**
 * Dibuja o actualiza el gráfico de líneas por periodo.
 * @param {Object<string, number>} datos - Totales agrupados por mes o semana.
 * @returns {void}
 * Objetivo: mostrar la evolución temporal del gasto.
 */
export function renderGraficoPeriodo(datos) {
    const labels = Object.keys(datos);
    const data = Object.values(datos);
    const canvas = document.querySelector('#grafico-periodos');

    if(graficoPeriodo === null) {
        graficoPeriodo = new Chart(canvas, {
            type: 'line',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Gastos en USD',
                    data: data,
                    borderColor: '#ef4548',
                    borderWidth: 2,
                }]
            },
            options: {
                maintainAspectRatio: false,
                animation: { duration: 250 },
                plugins: { legend: { labels: {
                    color: '#c5cccb', font: { family: 'IBM Plex Mono', size: 10 },
                    boxWidth: 10, boxHeight: 10, padding: 8
                } } }
            }
        });
        return;
    }

    graficoPeriodo.data.labels = labels;
    graficoPeriodo.data.datasets[0].data = data;
    graficoPeriodo.update();
}
