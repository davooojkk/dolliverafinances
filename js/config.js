/**
 * Configuración global de dollivera.
 * Constantes, catálogos iniciales y claves de persistencia.
 * No conoce DOM, storage ni estado: solo exporta valores.
 */

export const APP_NOMBRE = 'dollivera';
export const APP_SUBTITULO = 'finances';
export const APP_TITULO = 'dollivera — finances';
export const LOCALE = 'es-UY';

/** Versión del esquema persistido. Subir al agregar una migración. */
export const VERSION_ESQUEMA = 1;

/** Clave de localStorage donde vive el estado completo. */
export const CLAVE_STORAGE = 'dollivera.v1';

/** Clave donde se conserva una copia del JSON ilegible si la lectura falla. */
export const CLAVE_STORAGE_CORRUPTO = 'dollivera.v1.corrupto';

/** Vistas principales de la app. `usaMes` indica si comparten el selector de mes. */
export const VISTAS = [
  { id: 'mes', etiqueta: 'Mes', usaMes: true },
  { id: 'gastos', etiqueta: 'Gastos', usaMes: true },
  { id: 'ingresos', etiqueta: 'Ingresos', usaMes: true },
  { id: 'fijos', etiqueta: 'Fijos', usaMes: true },
  { id: 'historial', etiqueta: 'Historial', usaMes: false },
  { id: 'ajustes', etiqueta: 'Ajustes', usaMes: false },
];

export const VISTA_INICIAL = 'mes';

export const TEMAS = ['oscuro', 'claro'];
export const TEMA_DEFAULT = 'oscuro';

export const MONEDA_BASE_DEFAULT = 'BRL';

/** Lista curada de monedas ISO disponibles para agregar. */
export const MONEDAS_CURADAS = [
  { codigo: 'BRL', nombre: 'Real brasileño' },
  { codigo: 'UYU', nombre: 'Peso uruguayo' },
  { codigo: 'USD', nombre: 'Dólar estadounidense' },
  { codigo: 'ARS', nombre: 'Peso argentino' },
  { codigo: 'CLP', nombre: 'Peso chileno' },
  { codigo: 'PYG', nombre: 'Guaraní paraguayo' },
  { codigo: 'BOB', nombre: 'Boliviano' },
  { codigo: 'PEN', nombre: 'Sol peruano' },
  { codigo: 'COP', nombre: 'Peso colombiano' },
  { codigo: 'MXN', nombre: 'Peso mexicano' },
  { codigo: 'EUR', nombre: 'Euro' },
  { codigo: 'GBP', nombre: 'Libra esterlina' },
  { codigo: 'CHF', nombre: 'Franco suizo' },
  { codigo: 'CAD', nombre: 'Dólar canadiense' },
  { codigo: 'AUD', nombre: 'Dólar australiano' },
  { codigo: 'JPY', nombre: 'Yen japonés' },
];

/** Monedas activas al crear el estado inicial. */
export const MONEDAS_INICIALES = ['BRL', 'UYU', 'USD'];

/** Tasas iniciales de referencia (1 USD = X moneda) hasta la primera consulta a la API. */
export const TASAS_INICIALES = {
  USD: 1,
  BRL: 5.4,
  UYU: 40,
};

/** Categorías iniciales (las 8 de la planilla). */
export const CATEGORIAS_INICIALES = [
  { id: 'cat_delivery', nombre: 'delivery/restaurant', color: '#e5484d' },
  { id: 'cat_salud', nombre: 'salud/cuidado', color: '#3fb47f' },
  { id: 'cat_insumos', nombre: 'insumos', color: '#e0a13a' },
  { id: 'cat_gato', nombre: 'gato', color: '#a78bfa' },
  { id: 'cat_transporte', nombre: 'transporte', color: '#38bdf8' },
  { id: 'cat_consumo', nombre: 'consumo', color: '#f472b6' },
  { id: 'cat_deuda', nombre: 'deuda', color: '#ef7d3a' },
  { id: 'cat_hogar', nombre: 'hogar', color: '#94a3b8' },
];

export const TIPOS_REGLA_INVERSION = ['porcentaje', 'fijo'];

/** Regla global por defecto: 20 % de los ingresos recurrentes. */
export const REGLA_INVERSION_DEFAULT = { tipo: 'porcentaje', valor: 20 };

/** Base de las cotizaciones de la API (1 USD = X). */
export const MONEDA_TASAS = 'USD';

/** Endpoint público de cotizaciones (sin API key). */
export const API_COTIZACIONES_URL = 'https://api.exchangerate.fun/latest?base=USD';

/** Frecuencia de refresco automático de cotizaciones: 5 minutos. */
export const INTERVALO_COTIZACIONES_MS = 5 * 60 * 1000;

/** Color por defecto al crear una categoría nueva. */
export const COLOR_CATEGORIA_DEFAULT = '#94a3b8';
