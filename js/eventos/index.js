/**
 * Inicialización de la capa de eventos.
 * Cada módulo de eventos registra su delegación sobre contenedores.
 */

import { activarNavegacion } from './navegacion.js';

/** Activa todos los listeners de la app. */
export function iniciarEventos() {
  activarNavegacion();
}
