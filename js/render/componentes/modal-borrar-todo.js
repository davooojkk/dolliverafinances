/**
 * Modal de confirmación fuerte para borrar todos los datos.
 * Antes de borrar se descarga automáticamente un backup JSON.
 */

import { escaparHtml } from '../escapar.js';
import { capturarFoco, restaurarFoco } from '../foco.js';
import { icono } from '../iconos.js';

let dialogo = null;
let focoOrigen = null;

function plantilla(modal) {
  return `
    <dialog class="modal modal--peligro" id="modal-borrar-todo" aria-labelledby="modal-borrar-todo-titulo">
      <form class="form-gasto" id="form-borrar-todo" novalidate>
        <header class="modal__cabecera">
          <div>
            <p class="modal__sobretitulo">Zona de riesgo</p>
            <h2 class="modal__titulo" id="modal-borrar-todo-titulo">Borrar todos los datos</h2>
          </div>
          <button type="button" class="boton boton--fantasma boton--icono" data-accion="cerrar-modal-borrar-todo" aria-label="Cerrar">
            ${icono('cerrar')}
          </button>
        </header>

        <div class="modal__cuerpo">
          <p>Se eliminan los meses, movimientos, plantillas, presupuestos, categorías personalizadas y ajustes de este navegador. La app vuelve a los valores por defecto.</p>
          <p class="panel__detalle">Antes de borrar se descarga automáticamente un backup JSON. Si el navegador no permite la descarga, no se borra nada.</p>
          <div class="campo">
            <label class="campo__etiqueta" for="borrar-todo-confirmacion">Escribí <strong>BORRAR</strong> para confirmar</label>
            <input
              class="entrada"
              id="borrar-todo-confirmacion"
              type="text"
              autocomplete="off"
              autocapitalize="characters"
              spellcheck="false"
              placeholder="BORRAR"
              autofocus
              aria-describedby="error-borrar-todo"
            />
            <p class="campo__error" id="error-borrar-todo" role="alert" data-error-borrar-todo>${escaparHtml(modal.error ?? '')}</p>
          </div>
        </div>

        <footer class="modal__pie">
          <button type="button" class="boton boton--secundario" data-accion="cerrar-modal-borrar-todo">Cancelar</button>
          <button type="submit" class="boton boton--peligro">Descargar backup y borrar todo</button>
        </footer>
      </form>
    </dialog>`;
}

function desmontarModal() {
  if (!dialogo) return;

  const anterior = dialogo;
  const memoriaFoco = focoOrigen;
  dialogo = null;
  focoOrigen = null;
  if (anterior.open && anterior.isConnected) anterior.close();
  anterior.remove();
  restaurarFoco(document, memoriaFoco);
}

/** Sincroniza el DOM con el estado del modal de borrar todo. */
export function renderModalBorrarTodo(estado) {
  const contenedor = document.getElementById('modales');
  if (!contenedor) return;

  const modal = estado.ui.modal?.tipo === 'borrar-todo' ? estado.ui.modal : null;

  if (!modal) {
    desmontarModal();
    return;
  }

  if (!dialogo || !dialogo.isConnected) {
    desmontarModal();
    contenedor.insertAdjacentHTML('beforeend', plantilla(modal));
    dialogo = contenedor.querySelector('#modal-borrar-todo');
    focoOrigen = capturarFoco(document);
    if (dialogo && !dialogo.open) dialogo.showModal();
    return;
  }

  const error = dialogo.querySelector('[data-error-borrar-todo]');
  const campo = dialogo.querySelector('#borrar-todo-confirmacion');
  const mensaje = modal.error ?? '';
  const cambio = Boolean(error) && error.textContent !== mensaje;

  if (error) error.textContent = mensaje;
  if (mensaje) campo?.setAttribute('aria-invalid', 'true');
  else campo?.removeAttribute('aria-invalid');

  if (cambio && mensaje) campo?.focus({ preventScroll: true });
}
