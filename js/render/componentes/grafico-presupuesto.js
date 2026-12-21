/**
 * Gráfico de barras «Presupuesto vs gastado» (Chart.js local, único gráfico).
 * Los importes se pasan en centavos para no perder precisión.
 */

import { LOCALE } from '../../config.js';
import { formatearMonto } from '../formato.js';

let grafico = null;

function variableCss(nombre, respaldo) {
  const valor = getComputedStyle(document.documentElement).getPropertyValue(nombre).trim();
  return valor || respaldo;
}

/** Destruye la instancia activa antes de re-renderizar la vista. */
export function destruirGraficoPresupuesto() {
  if (grafico) {
    grafico.destroy();
    grafico = null;
  }
}

/**
 * Monta el gráfico de barras si hay datos y Chart.js está cargado.
 * @param {HTMLCanvasElement|null} canvas
 * @param {Array<object>} filas Filas de presupuesto por categoría.
 * @param {string} monedaBase
 */
export function montarGraficoPresupuesto(canvas, filas, monedaBase) {
  if (!canvas || typeof window.Chart !== 'function') return null;

  const conDatos = (filas ?? []).filter((fila) => fila.presupuesto > 0 || fila.gastado > 0);
  if (conDatos.length === 0) return null;

  destruirGraficoPresupuesto();

  const texto = variableCss('--texto-suave', '#9fb0ac');
  const textoFuerte = variableCss('--texto', '#f1f4f3');
  const borde = variableCss('--grafico-grilla', '#263037');
  const bordeFuerte = variableCss('--borde-fuerte', '#32424d');
  const panelAlto = variableCss('--panel-alto', '#1c262e');
  const colorPresupuesto = variableCss('--grafico-presupuesto', '#849591');
  const colorGastadoOk = variableCss('--grafico-gastado-ok', '#3fb47f');
  const colorGastadoExcedido = variableCss('--grafico-excedido', '#ef6b70');
  const fuente = variableCss('--fuente-ui', 'sans-serif');
  const compacto = new Intl.NumberFormat(LOCALE, { notation: 'compact', maximumFractionDigits: 1 });

  grafico = new window.Chart(canvas, {
    type: 'bar',
    data: {
      labels: conDatos.map((fila) => fila.nombre),
      datasets: [
        {
          label: 'Presupuesto',
          data: conDatos.map((fila) => fila.presupuesto),
          backgroundColor: colorPresupuesto,
          borderRadius: 6,
          maxBarThickness: 28,
        },
        {
          label: 'Gastado',
          data: conDatos.map((fila) => fila.gastado),
          backgroundColor: conDatos.map((fila) => (
            fila.excedida ? colorGastadoExcedido : colorGastadoOk
          )),
          borderRadius: 6,
          maxBarThickness: 28,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: {
          position: 'top',
          align: 'end',
          labels: {
            color: texto,
            usePointStyle: true,
            pointStyle: 'rectRounded',
            boxWidth: 10,
            boxHeight: 10,
            font: { family: fuente, size: 12 },
          },
        },
        tooltip: {
          backgroundColor: panelAlto,
          titleColor: textoFuerte,
          bodyColor: texto,
          borderColor: bordeFuerte,
          borderWidth: 1,
          callbacks: {
            label: (contexto) => `${contexto.dataset.label}: ${formatearMonto(Math.round(contexto.parsed.y), monedaBase)}`,
          },
        },
      },
      scales: {
        x: {
          grid: { display: false },
          border: { color: borde },
          ticks: {
            color: texto,
            maxRotation: 45,
            font: { family: fuente, size: 11 },
          },
        },
        y: {
          beginAtZero: true,
          grid: { color: borde },
          border: { display: false },
          ticks: {
            color: texto,
            font: { family: fuente, size: 11 },
            callback: (valor) => compacto.format(Number(valor) / 100),
          },
        },
      },
    },
  });

  return grafico;
}
