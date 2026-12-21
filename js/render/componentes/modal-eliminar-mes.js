/**
 * Modal de confirmación fuerte para eliminar un mes registrado.
 * Exige escribir ELIMINAR; la acción no se puede deshacer.
 */

import { etiquetaMes } from '../../util/fechas.js';
import { escaparHtml } from '../escapar.js';
import { capturarFoco, restaurarFoco } from '../foco.js';
import { icono } from '../iconos.js';

let dialogo = null;
let claveModal = null;
let focoOrigen = null;

function plantilla(estado, modal) {
  const clave = estado.ui.mes;
  const nombreMes = etiquetaMes(clave);

  return `
    <dialog class="modal modal--peligro" id="modal-eliminar-mes" aria-labelledby="modal-eliminar-mes-titulo">
      <form class="form-gasto" id="form-eliminar-mes" data-clave="${escaparHtml(clave)}" novalidate>
        <header class="modal__cabecera">
          <div>
            <p class="modal__sobretitulo">Zona de riesgo</p>
            <h2 class="modal__titulo" id="modal-eliminar-mes-titulo">Eliminar ${escaparHtml(nombreMes)}</h2>
          </div>
          <button type="button" class="boton boton--fantasma boton--icono" data-accion="cerrar-modal-eliminar-mes" aria-label="Cerrar">
            ${icono('cerrar')}
          </button>
        </header>

        <div class="modal__cuerpo">
          <p>Se eliminan los ingresos, gastos, gastos fijos, pendientes, presupuestos e inversión de <strong>${escaparHtml(nombreMes)}</strong>.</p>
          <p class="panel__detalle">Si después creás un mes nuevo, los gastos fijos impagos de este mes ya no se arrastrarán. Esta acción no se puede deshacer.</p>
          <div class="campo">
            <label class="campo__etiqueta" for="eliminar-mes-confirmacion">Escribí <strong>ELIMINAR</strong> para confirmar</label>
            <input
              class="entrada"
              id="eliminar-mes-confirmacion"
              type="text"
              autocomplete="off"
              autocapitalize="characters"
              spellcheck="false"
              placeholder="ELIMINAR"
              autofocus
              aria-describedby="error-eliminar-mes"
            />
            <p class="campo__error" id="error-eliminar-mes" role="alert" data-error-eliminar-mes>${escaparHtml(modal.error ?? '')}</p>
          </div>
        </div>

        <footer class="modal__pie">
          <button type="button" class="boton boton--secundario" data-accion="cerrar-modal-eliminar-mes">Cancelar</button>
          <button type="submit" class="boton boton--peligro">Eliminar mes</button>
        </footer>
      </form>
    </dialog>`;
}

function desmontarModal() {
  if (!dialogo) return;

  const anterior = dialogo;
  const memoriaFoco = focoOrigen;
  dialogo = null;
  claveModal = null;
  focoOrigen = null;
  if (anterior.open && anterior.isConnected) anterior.close();
  anterior.remove();
  restaurarFoco(document, memoriaFoco);
}

/** Sincroniza el DOM con el estado del modal de eliminar mes. */
export function renderModalEliminarMes(estado) {
  const contenedor = document.getElementById('modales');
  if (!contenedor) return;

  const modal = estado.ui.modal?.tipo === 'eliminar-mes' ? estado.ui.modal : null;

  if (!modal) {
    desmontarModal();
    return;
  }

  const clave = `${estado.ui.mes}`;

  if (clave !== claveModal || !dialogo || !dialogo.isConnected) {
    desmontarModal();
    contenedor.insertAdjacentHTML('beforeend', plantilla(estado, modal));
    dialogo = contenedor.querySelector('#modal-eliminar-mes');
    claveModal = clave;
    focoOrigen = capturarFoco(document);
    if (dialogo && !dialogo.open) dialogo.showModal();
    return;
  }

  const error = dialogo.querySelector('[data-error-eliminar-mes]');
  const campo = dialogo.querySelector('#eliminar-mes-confirmacion');
  const mensaje = modal.error ?? '';

  if (error && error.textContent !== mensaje) {
    error.textContent = mensaje;
    if (mensaje) {
      campo?.setAttribute('aria-invalid', 'true');
      campo?.focus({ preventScroll: true });
    } else {
      campo?.removeAttribute('aria-invalid');
    }
  }
}
