/**
 * Hoja «Más» (solo móvil): destinos Historial y Ajustes.
 * Se monta en `#modales` según `ui.masAbierto`; usa `<dialog>` modal nativo.
 */

import { icono } from '../iconos.js';

const DESTINOS = [
  {
    vista: 'historial',
    etiqueta: 'Historial',
    descripcion: 'Evolución mensual y totales del año',
  },
  {
    vista: 'ajustes',
    etiqueta: 'Ajustes',
    descripcion: 'Monedas, categorías, plantillas y datos',
  },
];

function plantilla() {
  const items = DESTINOS.map((destino) => `
    <li>
      <button
        type="button"
        class="hoja-mas__item"
        data-accion="cambiar-vista"
        data-vista="${destino.vista}"
      >
        <span class="hoja-mas__icono">${icono(destino.vista)}</span>
        <span class="hoja-mas__texto">
          <span class="hoja-mas__etiqueta">${destino.etiqueta}</span>
          <span class="hoja-mas__descripcion">${destino.descripcion}</span>
        </span>
        ${icono('chevron-derecha', 'hoja-mas__flecha')}
      </button>
    </li>`).join('');

  return `
    <dialog class="modal hoja-mas" id="menu-mas" aria-labelledby="menu-mas-titulo">
      <div class="modal__asa" aria-hidden="true"></div>
      <header class="modal__cabecera">
        <h2 class="modal__titulo" id="menu-mas-titulo">Más</h2>
        <button
          type="button"
          class="boton boton--fantasma boton--icono"
          data-accion="cerrar-mas"
          aria-label="Cerrar"
        >${icono('cerrar')}</button>
      </header>
      <nav class="modal__cuerpo hoja-mas__cuerpo" aria-label="Más destinos">
        <ul class="hoja-mas__lista">${items}
        </ul>
      </nav>
    </dialog>`;
}

function sincronizarActivo(dialogo, vista) {
  for (const item of dialogo.querySelectorAll('.hoja-mas__item')) {
    if (item.dataset.vista === vista) item.setAttribute('aria-current', 'page');
    else item.removeAttribute('aria-current');
  }
}

/** Monta, actualiza o desmonta la hoja según `ui.masAbierto`. */
export function renderMenuMas(estado) {
  const contenedor = document.getElementById('modales');
  if (!contenedor) return;

  const abierto = Boolean(estado.ui.masAbierto);
  let dialogo = contenedor.querySelector('#menu-mas');

  if (!abierto) {
    if (dialogo) {
      if (dialogo.open) dialogo.close();
      dialogo.remove();
    }
    return;
  }

  if (!dialogo) {
    contenedor.insertAdjacentHTML('beforeend', plantilla());
    dialogo = contenedor.querySelector('#menu-mas');
    sincronizarActivo(dialogo, estado.ui.vista);
    if (!dialogo.open) dialogo.showModal();
    dialogo.querySelector('.hoja-mas__item')?.focus();
    return;
  }

  sincronizarActivo(dialogo, estado.ui.vista);
}
