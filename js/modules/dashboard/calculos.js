import { obtenerCotizaciones } from "./cotizaciones.js";

/**
 * Suma los montos de los gastos de una moneda concreta.
 * @param {Object[]} gastos - Lista de gastos.
 * @param {string} moneda - Moneda a filtrar (usd, brl, uyu).
 * @returns {number} Total en esa moneda.
 * Objetivo: alimentar el total por moneda del dashboard.
 */
export function calcularTotalMonedas(gastos, moneda) {
    const totalMoneda = gastos.filter((gasto) => gasto.moneda === moneda)
    .reduce((acc, gasto) => {

        const total = acc + gasto.monto;

        return total;
    }, 0);

    return totalMoneda;
}

/**
 * Convierte un gasto a USD usando las cotizaciones.
 * @param {Object} gasto - Gasto con moneda y monto.
 * @param {{BRL:string|number, UYU:string|number}|null} cotizaciones - Cotizaciones actuales.
 * @returns {number|null} Monto en USD o null si faltan cotizaciones.
 * Objetivo: unificar todos los gastos en una moneda común.
 */
export function convertirUSD(gasto, cotizaciones) {
    if(gasto.moneda.toLowerCase() === 'usd') {
        return gasto.monto;
    }
      if(!cotizaciones) {
        return null;
    }
    if(gasto.moneda.toLowerCase() === 'brl') {
        return gasto.monto / cotizaciones.BRL;
    }
    if(gasto.moneda.toLowerCase() === 'uyu') {
        return gasto.monto / cotizaciones.UYU;
    }
}

/**
 * Suma en USD todos los gastos de una lista.
 * @param {Object[]} gastos - Gastos a sumar.
 * @param {Object|null} cotizaciones - Cotizaciones para convertir.
 * @returns {number|null} Total en USD o null si falta alguna conversión.
 * Objetivo: obtener el total global en una moneda común.
 */
function calcularTotalUSD(gastos, cotizaciones) {
    const totalUSD = gastos.map((gasto) => { return convertirUSD(gasto, cotizaciones); })
    .reduce((acc, monto) => {

        if(acc === null || monto === null) {
            return null;
        }

        return acc + monto;

    }, 0)

    return totalUSD;

}

/**
 * Agrupa y suma los gastos por categoría en USD.
 * @param {Object[]} gastos - Gastos a agrupar.
 * @param {Object|null} cotizaciones - Cotizaciones para convertir.
 * @returns {Object<string, number>|null} Totales por categoría o null si falla la conversión.
 * Objetivo: preparar los datos del gráfico por categoría.
 */
function calcularGastosCategorias(gastos, cotizaciones) {
    const objetoGastos = {};
    for (const gasto of gastos) {
        const montoUSD = convertirUSD(gasto, cotizaciones);
        if(montoUSD === null) { return null; };
        if(objetoGastos[gasto.categoria] === undefined) { objetoGastos[gasto.categoria] = 0}
        objetoGastos[gasto.categoria] += montoUSD;
    }

    return objetoGastos;
}

/**
 * Calcula el porcentaje de cada categoría sobre el total.
 * @param {Object<string, number>} gastosCategorias - Totales por categoría.
 * @param {number|null} totalUSD - Total global en USD.
 * @returns {Object<string, number>|null} Porcentajes por categoría; {} si el total es 0.
 * Objetivo: dimensionar porciones del gráfico de categorías.
 */
function calcularPorcentajesCategorias(gastosCategorias, totalUSD) {
    if(totalUSD === null) { return null; };
    if(totalUSD === 0) { return {}; };

    const porcentajes = {};

    for (const [categoria, monto] of Object.entries(gastosCategorias)) {

        porcentajes[categoria] = Number(((monto / totalUSD) * 100).toFixed(1));


    }

    return porcentajes;

}

/**
 * Prepara los porcentajes por categoría para el gráfico de torta.
 * @param {Object[]} gastos - Gastos registrados.
 * @param {Object|null} cotizaciones - Cotizaciones actuales.
 * @returns {Object<string, number>|null} Porcentajes por categoría o null si no hay conversión.
 * Objetivo: entregar datos listos a la capa de render.
 */
export function prepararDatosGrafico(gastos, cotizaciones) {

    const totalUSD = calcularTotalUSD(gastos, cotizaciones);
    const gastosCategorias = calcularGastosCategorias(gastos, cotizaciones);
    const porcentajesCategorias = calcularPorcentajesCategorias(gastosCategorias, totalUSD);

    return porcentajesCategorias;
};

/**
 * Calcula la fecha de corte de un periodo de meses.
 * @param {number} periodo - Meses hacia atrás.
 * @param {Date} [fechaBase=new Date()] - Fecha de referencia.
 * @returns {Date} Fecha límite local, ajustada al último día del mes destino.
 * Objetivo: evitar duplicar el cálculo y los desbordes de fin de mes.
 */
function obtenerFechaLimitePeriodo(periodo, fechaBase = new Date()) {
    const mesDestino = fechaBase.getMonth() - periodo;
    const diasMesDestino = new Date(fechaBase.getFullYear(), mesDestino + 1, 0).getDate();
    const diaDestino = Math.min(fechaBase.getDate(), diasMesDestino);

    return new Date(fechaBase.getFullYear(), mesDestino, diaDestino);
}

/**
 * Filtra los gastos dentro de un periodo de meses.
 * @param {number} periodo - Meses hacia atrás.
 * @param {Object[]} gastos - Gastos registrados.
 * @param {Date} [fechaBase=new Date()] - Fecha de referencia.
 * @returns {Object[]} Gastos del periodo, sin fechas futuras.
 * Objetivo: compartir el mismo criterio temporal en totales y gráficos.
 */
function filtrarGastosPeriodo(periodo, gastos, fechaBase = new Date()) {
    const fechaLimite = obtenerFechaLimitePeriodo(periodo, fechaBase);

    return gastos.filter((gasto) => {
        const fecha = new Date(`${gasto.fecha}T00:00:00`);
        return fecha >= fechaLimite && fecha <= fechaBase;
    });
}

/**
 * Suma en USD los gastos dentro de un periodo de meses.
 * @param {number} periodo - Meses hacia atrás.
 * @param {Object[]} gastos - Gastos registrados.
 * @returns {number|null} Total del periodo o null si faltan cotizaciones.
 * Objetivo: calcular el total mostrado para el filtro de periodo.
 */
export function calcularGastosPeriodo(periodo, gastos) {
    const gastosPeriodo = filtrarGastosPeriodo(periodo, gastos);
    const cotizaciones = obtenerCotizaciones();

    if(!(cotizaciones)) { return null; }
    const total = calcularTotalUSD(gastosPeriodo, cotizaciones);
    return total;
}

/**
 * Agrupa y suma los gastos por semana.
 * @param {Object[]} gastos - Gastos del periodo.
 * @param {Date} fechaBase - Fecha de referencia.
 * @param {Object|null} cotizaciones - Cotizaciones para convertir.
 * @param {Function} convertirUSD - Conversor gasto→USD.
 * @returns {Object<string, number>} Totales por semana.
 * Objetivo: preparar la serie semanal del gráfico.
 */
function agruparGastosPorSemana(gastos, fechaBase, cotizaciones, convertirUSD) {
    const gastosPorSemana = {};

    for (const gasto of gastos) {
        const diasAtras = (fechaBase - new Date(`${gasto.fecha}T00:00:00`)) / 86400000;
        if(diasAtras > 28) { continue }

        const posicion = 28 - diasAtras;
        const semana = `Semana ${Math.floor(posicion / 7) + 1}`;

        if(!(semana in gastosPorSemana)) {
            gastosPorSemana[semana] = 0;
        }

        gastosPorSemana[semana] += convertirUSD(gasto, cotizaciones);
    }

    return gastosPorSemana;
}

/**
 * Agrupa y suma los gastos por mes.
 * @param {Object[]} gastos - Gastos del periodo.
 * @param {Object|null} cotizaciones - Cotizaciones para convertir.
 * @param {Function} convertirUSD - Conversor gasto→USD.
 * @returns {Object<string, number>} Totales por mes en formato YYYY-MM.
 * Objetivo: preparar la serie mensual del gráfico.
 */
function agruparGastosPorMes(gastos, cotizaciones, convertirUSD) {
    const gastosPorMes = {};

    for (const gasto of gastos) {
        const mes = gasto.fecha.split('-').slice(0,2).join('-');

        if(!(mes in gastosPorMes)) {
            gastosPorMes[mes] = 0;
        }

        gastosPorMes[mes] += convertirUSD(gasto, cotizaciones);
    }

    return gastosPorMes;
}

/**
 * Agrupa los gastos por mes o por semana dentro del periodo.
 * @param {number} periodo - Meses hacia atrás (1 usa semanas).
 * @param {Object[]} gastos - Gastos registrados.
 * @param {Function} convertirUSD - Conversor gasto→USD.
 * @returns {Object<string, number>} Totales agrupados por periodo.
 * Objetivo: alimentar el gráfico de evolución temporal.
 */
export function calcularTotalesGrafico(periodo, gastos, convertirUSD) {
    const fechaBase = new Date();
    const gastosPeriodo = filtrarGastosPeriodo(periodo, gastos, fechaBase);
    const cotizaciones = obtenerCotizaciones();

    if(periodo === 1) {
        return agruparGastosPorSemana(gastosPeriodo, fechaBase, cotizaciones, convertirUSD);
    }

    return agruparGastosPorMes(gastosPeriodo, cotizaciones, convertirUSD);
}
