/**
 * Normalización de montos escritos por el usuario.
 * Todos los montos se guardan en centavos enteros.
 */

/**
 * Convierte texto o número a centavos enteros.
 * Acepta coma o punto como separador decimal y separadores de miles simples.
 * Devuelve `NaN` si el valor no es un número válido.
 * @param {string|number} valor
 * @returns {number}
 */
export function centavosDesdeTexto(valor) {
  if (typeof valor === 'number') {
    return Number.isFinite(valor) ? Math.round(valor * 100) : NaN;
  }

  let texto = String(valor ?? '').trim().replace(/[\s\u00a0]/g, '');
  if (!texto) return NaN;

  texto = texto.replace(/[^\d.,-]/g, '');
  if (!texto || texto === '-') return NaN;

  const ultimaComa = texto.lastIndexOf(',');
  const ultimoPunto = texto.lastIndexOf('.');

  if (ultimaComa > -1 && ultimoPunto > -1) {
    if (ultimaComa > ultimoPunto) {
      texto = texto.replace(/\./g, '').replace(',', '.');
    } else {
      texto = texto.replace(/,/g, '');
    }
  } else if (ultimaComa > -1) {
    texto = texto.replace(',', '.');
  }

  const numero = Number(texto);
  return Number.isFinite(numero) ? Math.round(numero * 100) : NaN;
}

/**
 * Formatea centavos como texto editable para un input (sin símbolo ni miles).
 * Ejemplo: 123456 → «1234,56».
 */
export function montoParaInput(centavos) {
  const valor = Number.isFinite(centavos) ? centavos : 0;
  return (valor / 100).toFixed(2).replace('.', ',');
}

/**
 * Convierte el texto de una tasa de cambio a número positivo.
 * Devuelve `NaN` si no es válida.
 */
export function tasaDesdeTexto(valor) {
  if (typeof valor === 'number') return Number.isFinite(valor) && valor > 0 ? valor : NaN;
  const texto = String(valor ?? '').trim().replace(',', '.');
  if (!texto) return NaN;
  const numero = Number(texto);
  return Number.isFinite(numero) && numero > 0 ? numero : NaN;
}

/**
 * Convierte el texto de un número no negativo (por ejemplo un porcentaje).
 * Acepta coma o punto decimal. Devuelve `NaN` si no es válido.
 */
export function numeroNoNegativoDesdeTexto(valor) {
  if (typeof valor === 'number') return Number.isFinite(valor) && valor >= 0 ? valor : NaN;
  const texto = String(valor ?? '').trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(texto)) return NaN;
  const numero = Number(texto);
  return Number.isFinite(numero) && numero >= 0 ? numero : NaN;
}
