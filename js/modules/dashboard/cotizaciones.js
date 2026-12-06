let cotizacionesActuales = null;

/**
 * Consulta las cotizaciones BRL y UYU con base USD.
 * @returns {Promise<{rates:{BRL:number, UYU:number}}|null>} Respuesta válida de la API o null.
 * Objetivo: aislar la comunicación con la API.
 */
async function consultarCotizaciones() {
    try {
        const apiResultado = await fetch('https://api.exchangerate.fun/latest?base=USD');
        if (!apiResultado.ok) {
            throw new Error('Error al consultar las cotizaciones!');
        }

        const cotizacion = await apiResultado.json();
        const tasasValidas = Number.isFinite(cotizacion.rates?.BRL)
            && Number.isFinite(cotizacion.rates?.UYU);

        if (!tasasValidas) {
            throw new Error('Respuesta de cotizaciones inválida!');
        }

        return cotizacion;
    } catch {
        console.error('La consulta API no logró completarse. Es probable que las cotizaciones actuales no sean precisas!');
        return null;
    }
}

/**
 * Formatea y guarda las cotizaciones en caché.
 * @returns {Promise<{BRL:string, UYU:string, fecha:Date}|null>} Cotizaciones actualizadas o las últimas cacheadas.
 * Objetivo: mantener una única fuente de cotizaciones para cálculos y render.
 */
async function actualizarCotizaciones() {
    const cotizacion = await consultarCotizaciones();

    if (cotizacion !== null) {
        cotizacionesActuales = {
            BRL: cotizacion.rates.BRL.toFixed(1),
            UYU: cotizacion.rates.UYU.toFixed(1),
            fecha: new Date()
        };
    }

    return cotizacionesActuales;
}

/**
 * Refresca cotizaciones y las vistas que dependen de ellas.
 * @param {Function} actualizarGrafico - Callback para refrescar el gráfico.
 * @param {Function} renderCotizaciones - Callback para pintar cotizaciones.
 * @param {Function} actualizarPeriodo - Callback para actualizar el periodo.
 * @returns {Promise<void>}
 * Objetivo: ejecutar un ciclo completo de actualización.
 */
async function actualizarCotizacionesYVistas(actualizarGrafico, renderCotizaciones, actualizarPeriodo) {
    const cotizaciones = await actualizarCotizaciones();
    await actualizarGrafico();
    await actualizarPeriodo();

    if (cotizaciones !== null) {
        renderCotizaciones(cotizaciones);
    }
}

/**
 * Inicia la carga y la actualización periódica de cotizaciones.
 * @param {Function} actualizarGrafico - Callback para refrescar el gráfico.
 * @param {Function} renderCotizaciones - Callback para pintar cotizaciones.
 * @param {Function} actualizarPeriodo - Callback para actualizar el periodo.
 * @returns {Promise<void>}
 * Objetivo: mantener el dashboard sincronizado cada 5 minutos.
 */
export async function iniciarCotizaciones(actualizarGrafico, renderCotizaciones, actualizarPeriodo) {
    await actualizarCotizacionesYVistas(actualizarGrafico, renderCotizaciones, actualizarPeriodo);

    setInterval(() => {
        actualizarCotizacionesYVistas(actualizarGrafico, renderCotizaciones, actualizarPeriodo);
    }, 300 * 1000);
}

/**
 * Devuelve las cotizaciones cacheadas en memoria.
 * @returns {{BRL:string, UYU:string, fecha:Date}|null} Últimas cotizaciones o null.
 * Objetivo: evitar repetir fetch en cálculos y render.
 */
export function obtenerCotizaciones() {
    return cotizacionesActuales;
}
