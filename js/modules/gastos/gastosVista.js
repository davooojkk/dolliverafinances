import { actualizarTotalMonedas } from "../dashboard/dashboardEvents.js";
import { actualizarGrafico } from "../dashboard/renderDashboards.js";
import { renderGastos } from "../render.js";
import { obtenerGastos } from "./gastos.js";

/**
 * Refresca lista, total por moneda y gráfico de gastos.
 * @returns {void}
 * Objetivo: centralizar la actualización visual tras cambiar gastos.
 */
export function actualizarVistasGastos() {
  renderGastos(obtenerGastos());
  actualizarTotalMonedas();
  actualizarGrafico();
}
