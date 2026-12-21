/**
 * Shell responsive: barra lateral, barra superior móvil y navegación inferior.
 * Se monta una sola vez y luego solo se actualizan sus atributos para no perder el foco.
 */

import { APP_NOMBRE, APP_SUBTITULO, APP_TITULO, VISTAS } from '../config.js';
import { icono } from './iconos.js';

const VISTAS_LATERALES = VISTAS;
const VISTAS_INFERIORES = ['mes', 'gastos', 'ingresos', 'fijos'];
const VISTAS_EN_MAS = ['historial', 'ajustes'];

function marca(conSubtitulo) {
  return `
    <span class="marca__logo">${icono('marca')}</span>
    <span class="marca__texto">
      <span class="marca__nombre">${APP_NOMBRE}</span>
      ${conSubtitulo ? `<span class="marca__subtitulo">${APP_SUBTITULO}</span>` : ''}
    </span>`;
}

function botonNavegacion(vista, clase) {
  return `
    <button
      type="button"
      class="${clase}"
      data-accion="cambiar-vista"
      data-vista="${vista.id}"
    >
      ${icono(vista.id)}
      <span class="${clase}__etiqueta">${vista.etiqueta}</span>
    </button>`;
}

function plantillaLateral() {
  const items = VISTAS_LATERALES.map((vista) => {
    const alPie = vista.id === 'ajustes' ? ' barra-lateral__item--pie' : '';
    return `
      <li class="barra-lateral__item${alPie}">
        ${botonNavegacion(vista, 'barra-lateral__boton')}
      </li>`;
  }).join('');

  return `
    <div class="barra-lateral__marca marca">
      ${marca(true)}
    </div>
    <nav class="barra-lateral__nav" aria-label="Navegación principal">
      <ul class="barra-lateral__lista">${items}
      </ul>
    </nav>`;
}

function plantillaSuperior() {
  return `<div class="barra-superior__marca marca">${marca(false)}</div>`;
}

function plantillaInferior() {
  const botones = VISTAS_INFERIORES.map((id) => {
    const vista = VISTAS.find((opcion) => opcion.id === id);
    return `<li class="nav-inferior__item">${botonNavegacion(vista, 'nav-inferior__boton')}</li>`;
  }).join('');

  return `
    <ul class="nav-inferior__lista">
      ${botones}
      <li class="nav-inferior__item">
        <button
          type="button"
          class="nav-inferior__boton"
          data-accion="abrir-mas"
          aria-haspopup="dialog"
          aria-expanded="false"
        >
          ${icono('mas-opciones')}
          <span class="nav-inferior__boton__etiqueta">Más</span>
        </button>
      </li>
    </ul>`;
}

function sincronizarBotones(contenedor, vista) {
  for (const boton of contenedor.querySelectorAll('[data-accion="cambiar-vista"]')) {
    const activa = boton.dataset.vista === vista;
    boton.classList.toggle(`${boton.classList[0]}--activa`, activa);
    if (activa) boton.setAttribute('aria-current', 'page');
    else boton.removeAttribute('aria-current');
  }
}

/** Monta el shell (una vez) y sincroniza estados activos y título del documento. */
export function renderShell(estado) {
  const lateral = document.getElementById('barra-lateral');
  if (lateral && lateral.dataset.montada !== 'si') {
    lateral.innerHTML = plantillaLateral();
    lateral.dataset.montada = 'si';
  }

  const superior = document.getElementById('barra-superior');
  if (superior && superior.dataset.montada !== 'si') {
    superior.innerHTML = plantillaSuperior();
    superior.dataset.montada = 'si';
  }

  const inferior = document.getElementById('nav-inferior');
  if (inferior && inferior.dataset.montada !== 'si') {
    inferior.innerHTML = plantillaInferior();
    inferior.dataset.montada = 'si';
  }

  const { vista, masAbierto } = estado.ui;

  if (lateral) sincronizarBotones(lateral, vista);

  if (inferior) {
    sincronizarBotones(inferior, vista);
    const botonMas = inferior.querySelector('[data-accion="abrir-mas"]');
    if (botonMas) {
      const enMas = VISTAS_EN_MAS.includes(vista);
      botonMas.classList.toggle('nav-inferior__boton--activa', enMas);
      if (enMas) botonMas.setAttribute('aria-current', 'page');
      else botonMas.removeAttribute('aria-current');
      botonMas.setAttribute('aria-expanded', masAbierto ? 'true' : 'false');
    }
  }

  const vistaActual = VISTAS.find((opcion) => opcion.id === vista);
  document.title = `${vistaActual?.etiqueta ?? ''} · ${APP_TITULO}`;
}
