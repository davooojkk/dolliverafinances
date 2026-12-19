/**
 * Resúmenes de gastos fijos del mes y pendientes arrastrados.
 * Funciones puras; montos en centavos de la moneda base.
 */

function montoSeguro(monto) {
  return Number.isFinite(monto) ? monto : 0;
}

/**
 * Totales de los gastos fijos del mes según su estado de pago.
 * Los fijos cuentan siempre en los indicadores, pagados o no.
 */
export function resumenGastosFijos(mes) {
  const gastos = mes?.gastosFijos ?? [];
  let pagado = 0;
  let impago = 0;
  let cantidadPagados = 0;

  for (const fijo of gastos) {
    const monto = montoSeguro(fijo?.monto);
    if (fijo?.pagado === true) {
      pagado += monto;
      cantidadPagados += 1;
    } else {
      impago += monto;
    }
  }

  return {
    total: pagado + impago,
    pagado,
    impago,
    cantidad: gastos.length,
    cantidadPagados,
    cantidadImpagos: gastos.length - cantidadPagados,
  };
}

/**
 * Totales de los pendientes de meses anteriores mostrados en el mes.
 * Estar pagados o no nunca afecta los indicadores del mes.
 */
export function resumenPendientes(mes) {
  const pendientes = mes?.pagosPendientes ?? [];
  let pagado = 0;
  let impago = 0;
  let cantidadPagados = 0;

  for (const pendiente of pendientes) {
    const monto = montoSeguro(pendiente?.monto);
    if (pendiente?.fechaPago) {
      pagado += monto;
      cantidadPagados += 1;
    } else {
      impago += monto;
    }
  }

  return {
    total: pagado + impago,
    pagado,
    impago,
    cantidad: pendientes.length,
    cantidadPagados,
    cantidadImpagos: pendientes.length - cantidadPagados,
  };
}
