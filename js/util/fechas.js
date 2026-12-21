/**
 * Utilidades de fechas y meses calendario (clave `YYYY-MM`).
 * Funciones puras: sin DOM ni estado.
 */

const PATRON_CLAVE_MES = /^\d{4}-(0[1-9]|1[0-2])$/;

/** Devuelve la clave `YYYY-MM` de una fecha local. */
export function claveMes(fecha = new Date()) {
  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  return `${anio}-${mes}`;
}

/** Clave del mes calendario actual. */
export function mesActual() {
  return claveMes(new Date());
}

/** Indica si el valor tiene forma de clave de mes válida. */
export function esClaveMesValida(clave) {
  return typeof clave === 'string' && PATRON_CLAVE_MES.test(clave);
}

/** Indica si una fecha `YYYY-MM-DD` existe en el calendario. */
export function esFechaValida(fecha) {
  if (typeof fecha !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return false;
  const [anio, mes, dia] = fecha.split('-').map(Number);
  const fechaObjeto = new Date(anio, mes - 1, dia);
  return fechaObjeto.getFullYear() === anio
    && fechaObjeto.getMonth() === mes - 1
    && fechaObjeto.getDate() === dia;
}

/** Clave `YYYY-MM` de una fecha ISO válida, o `null` si la fecha no es válida. */
export function claveMesDeFecha(fecha) {
  return esFechaValida(fecha) ? fecha.slice(0, 7) : null;
}

/** Separa una clave de mes en `{ anio, mes }` (mes 1-12). Null si es inválida. */
export function partesMes(clave) {
  if (!esClaveMesValida(clave)) return null;
  const [anio, mes] = clave.split('-').map(Number);
  return { anio, mes };
}

/** Suma (o resta) meses a una clave `YYYY-MM`. */
export function sumarMeses(clave, delta) {
  const partes = partesMes(clave);
  if (!partes) return clave;
  const fecha = new Date(partes.anio, partes.mes - 1 + delta, 1);
  return claveMes(fecha);
}

/** Cantidad de días que tiene un mes. */
export function diasDelMes(clave) {
  const partes = partesMes(clave);
  if (!partes) return 0;
  return new Date(partes.anio, partes.mes, 0).getDate();
}

/** Fecha ISO `YYYY-MM-DD` dentro del mes, con el día limitado al último disponible. */
export function fechaEnMes(clave, dia = 1) {
  const partes = partesMes(clave);
  if (!partes) return '';
  const diaValido = Math.min(Math.max(1, Math.trunc(dia)), diasDelMes(clave));
  return `${clave}-${String(diaValido).padStart(2, '0')}`;
}

/** Fecha de hoy en formato `YYYY-MM-DD` (hora local). */
export function hoyIso() {
  const ahora = new Date();
  const mes = String(ahora.getMonth() + 1).padStart(2, '0');
  const dia = String(ahora.getDate()).padStart(2, '0');
  return `${ahora.getFullYear()}-${mes}-${dia}`;
}

/**
 * Etiqueta legible de un mes, por ejemplo «Junio de 2026».
 * @param {string} clave
 * @param {'largo'|'corto'} formato
 */
export function etiquetaMes(clave, formato = 'largo') {
  const partes = partesMes(clave);
  if (!partes) return clave;
  const fecha = new Date(partes.anio, partes.mes - 1, 1);
  const opciones = formato === 'corto'
    ? { month: 'short', year: '2-digit' }
    : { month: 'long', year: 'numeric' };
  const texto = new Intl.DateTimeFormat('es-UY', opciones).format(fecha);
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}
