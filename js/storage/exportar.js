/**
 * Generadores de backup JSON y CSV de gastos.
 * No tocan DOM ni storage: reciben datos y devuelven texto.
 */

import { montoEnBase } from '../calculos/totales.js';

/** Serializa el estado completo como backup JSON legible. */
export function generarBackupJson(datos) {
  return JSON.stringify(datos, null, 2);
}

function escaparCsv(valor) {
  const texto = String(valor ?? '');
  if (/[";\r\n]/.test(texto)) return `"${texto.replace(/"/g, '""')}"`;
  return texto;
}

function montoCsv(centavos) {
  const numero = Number.isFinite(centavos) ? centavos : 0;
  return (numero / 100).toFixed(2).replace('.', ',');
}

/**
 * Exporta todos los gastos variables de todos los meses como CSV (separador `;`).
 * Incluye monto original, moneda y equivalente en la moneda base vigente.
 */
export function generarCsvGastos(datos) {
  const { ajustes, meses } = datos;
  const nombresCategorias = new Map(
    (ajustes.categorias ?? []).map((categoria) => [categoria.id, categoria.nombre]),
  );

  const encabezados = [
    'Mes',
    'Fecha',
    'Descripción',
    'Categoría',
    'Monto original',
    'Moneda',
    `Monto en base (${ajustes.monedaBase})`,
  ];

  const lineas = [encabezados.map(escaparCsv).join(';')];

  const claves = Object.keys(meses ?? {}).sort();
  for (const clave of claves) {
    const gastos = meses[clave]?.gastos ?? [];
    const ordenados = [...gastos].sort((a, b) => (
      String(a.fecha).localeCompare(String(b.fecha)) || String(a.descripcion).localeCompare(String(b.descripcion))
    ));

    for (const gasto of ordenados) {
      lineas.push([
        clave,
        gasto.fecha,
        gasto.descripcion,
        nombresCategorias.get(gasto.categoriaId) ?? 'Sin categoría',
        montoCsv(gasto.monto),
        gasto.moneda,
        montoCsv(montoEnBase(gasto, ajustes)),
      ].map(escaparCsv).join(';'));
    }
  }

  return `\ufeff${lineas.join('\r\n')}\r\n`;
}
