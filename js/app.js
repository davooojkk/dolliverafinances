/**
 * Coordinador de la app: único dueño del estado y de las acciones.
 * Flujo: acción → (cálculos + storage) → estado → notifica → render.
 */

import { VISTAS, VISTA_INICIAL } from './config.js';
import { cargarEstado, guardarEstado } from './storage/almacen.js';
import { esClaveMesValida, mesActual } from './util/fechas.js';

/** @type {{ datos: object, ui: { vista: string, mes: string, aviso: object|null } }|null} */
let estado = null;
const suscriptores = new Set();
let secuenciaAvisos = 0;

function notificar() {
  for (const suscriptor of suscriptores) suscriptor(estado);
}

/**
 * Suscribe una función al estado. Se ejecuta en cada cambio.
 * @param {(estado: object) => void} suscriptor
 * @returns {() => void} Función para desuscribirse.
 */
export function suscribir(suscriptor) {
  suscriptores.add(suscriptor);
  if (estado) suscriptor(estado);
  return () => suscriptores.delete(suscriptor);
}

/** Estado actual completo (datos persistidos + estado de la UI). */
export function obtenerEstado() {
  return estado;
}

/** Datos persistidos del estado actual. */
export function obtenerDatos() {
  return estado?.datos ?? null;
}

/**
 * Arranca la app: carga el estado persistido y prepara la UI.
 * Persiste el estado inicial la primera vez.
 */
export function iniciarApp() {
  const { datos } = cargarEstado();

  estado = {
    datos,
    ui: {
      vista: VISTA_INICIAL,
      mes: mesActual(),
      aviso: null,
    },
  };

  notificar();
}

/**
 * Aplica una transformación inmutable a los datos y persiste el resultado.
 * Si el guardado falla, el estado en memoria no cambia.
 * @param {(datos: object) => object} transformacion
 * @returns {boolean} `true` si hubo cambios persistidos.
 */
function actualizarDatos(transformacion) {
  if (!estado) return false;

  const siguientes = transformacion(estado.datos);
  if (!siguientes || siguientes === estado.datos) return false;

  if (!guardarEstado(siguientes)) {
    avisar('No se pudieron guardar los cambios en este navegador.', 'error');
    return false;
  }

  estado = { ...estado, datos: siguientes };
  notificar();
  return true;
}

/**
 * Muestra un aviso temporal en la interfaz.
 * @param {string} mensaje
 * @param {'info'|'exito'|'error'} tipo
 * @param {{ etiqueta: string, accion: string, datos?: object }|null} accion Acción opcional (por ejemplo, Deshacer).
 */
export function avisar(mensaje, tipo = 'info', accion = null) {
  if (!estado) return;

  secuenciaAvisos += 1;
  estado = {
    ...estado,
    ui: {
      ...estado.ui,
      aviso: { id: secuenciaAvisos, mensaje, tipo, accion },
    },
  };
  notificar();
}

/** Cierra el aviso visible. */
export function descartarAviso() {
  if (!estado?.ui.aviso) return;

  estado = { ...estado, ui: { ...estado.ui, aviso: null } };
  notificar();
}

/** Cambia la vista activa. */
export function cambiarVista(vista) {
  if (!estado || estado.ui.vista === vista) return;
  if (!VISTAS.some((opcion) => opcion.id === vista)) return;

  estado = { ...estado, ui: { ...estado.ui, vista } };
  notificar();
}

/** Cambia el mes compartido por las vistas que lo usan. */
export function cambiarMes(clave) {
  if (!estado || !esClaveMesValida(clave) || estado.ui.mes === clave) return;

  estado = { ...estado, ui: { ...estado.ui, mes: clave } };
  notificar();
}

/**
 * Actualiza los ajustes de forma parcial y persiste.
 * @param {object} parcial Campos de ajustes a reemplazar.
 * @returns {boolean} `true` si se aplicó y guardó.
 */
export function actualizarAjustes(parcial) {
  if (!parcial || typeof parcial !== 'object') return false;

  return actualizarDatos((datos) => ({
    ...datos,
    ajustes: { ...datos.ajustes, ...parcial },
  }));
}
