/**
 * Arranque de dollivera: suscribe el render al estado e inicializa acciones y eventos.
 */

import { iniciarApp, iniciarCotizacionesAutomaticas, suscribir } from './app.js';
import { iniciarEventos } from './eventos/index.js';
import { render } from './render/index.js';

suscribir(render);
iniciarEventos();
iniciarApp();
iniciarCotizacionesAutomaticas();
