/**
 * Cabecera de la app: marca, navegación entre vistas y selector de mes compartido.
 * Se monta una sola vez y luego solo se actualizan sus atributos para no perder el foco.
 */

import { APP_NOMBRE, APP_SUBTITULO, APP_TITULO, VISTAS } from '../config.js';
import { icono } from './iconos.js';

function plantillaCabecera() {
  const botones = VISTAS.map((vista) => `
    <li class="navegacion__item">
      <button type="button" class="navegacion__boton" data-accion="cambiar-vista" data-vista="${vista.id}">
        ${icono(vista.id)}
        <span class="navegacion__etiqueta">${vista.etiqueta}</span>
      </button>
    </li>`).join('');

  return `
    <div class="cabecera__marca">
      <span class="cabecera__logo">${icono('marca')}</span>
      <span class="cabecera__nombre">${APP_NOMBRE}</span>
      <span class="cabecera__subtitulo">${APP_SUBTITULO}</span>
    </div>
    <nav class="navegacion" aria-label="Vistas principales">
      <ul class="navegacion__lista">${botones}
      </ul>
    </nav>
    <div class="selector-mes" id="selector-mes">
      <label class="selector-mes__etiqueta" for="campo-mes">Mes</label>
      <input class="selector-mes__campo" type="month" id="campo-mes" data-campo="mes" autocomplete="off" />
    </div>`;
}

/** Monta la cabecera (una vez) y sincroniza el estado activo. */
export function renderCabecera(estado) {
  const cabecera = document.getElementById('cabecera');
  if (!cabecera) return;

  if (cabecera.dataset.montada !== 'si') {
    cabecera.innerHTML = plantillaCabecera();
    cabecera.dataset.montada = 'si';
  }

  const { vista, mes } = estado.ui;
  const vistaActual = VISTAS.find((opcion) => opcion.id === vista);

  for (const boton of cabecera.querySelectorAll('[data-accion="cambiar-vista"]')) {
    const activa = boton.dataset.vista === vista;
    boton.classList.toggle('navegacion__boton--activa', activa);
    if (activa) boton.setAttribute('aria-current', 'page');
    else boton.removeAttribute('aria-current');
  }

  const bloqueMes = cabecera.querySelector('#selector-mes');
  if (bloqueMes) bloqueMes.hidden = !vistaActual?.usaMes;

  const campoMes = cabecera.querySelector('#campo-mes');
  if (campoMes && campoMes.value !== mes) campoMes.value = mes;

  document.title = `${vistaActual?.etiqueta ?? ''} · ${APP_TITULO}`;
}
