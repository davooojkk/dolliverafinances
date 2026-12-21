/**
 * Inicialización de la capa de eventos.
 * Cada módulo de eventos registra su delegación sobre contenedores.
 */

import { activarAjustes } from './ajustes.js';
import { activarFijos } from './fijos.js';
import { activarGastos } from './gastos.js';
import { activarIngresos } from './ingresos.js';
import { activarNavegacion } from './navegacion.js';

/** Activa todos los listeners de la app. */
export function iniciarEventos() {
  activarNavegacion();
  activarGastos();
  activarIngresos();
  activarFijos();
  activarAjustes();
}
