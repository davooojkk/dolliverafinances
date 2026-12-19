/**
 * Modal accesible de alta/edición de gasto fijo del mes.
 * Usa `<dialog>` nativo y delega los datos a app.js.
 */

import { montoParaInput } from '../../util/montos.js';
import { escaparHtml } from '../escapar.js';
import { capturarFoco, restaurarFoco } from '../foco.js';
import { icono } from '../iconos.js';

const CONTROLES_ERROR = {
  nombre: '#fijo-nombre',
  monto: '#fijo-monto',
};

const ORDEN_CAMPOS = ['nombre', 'monto'];

let dialogo = null;
let claveModal = null;
let firmaErrores = '';
let focoOrigen = null;

function errorCampo(campo) {
  return `<p class="campo__error" id="error-${campo}" data-error="${campo}" role="alert"></p>`;
}

function plantilla(estado, modal, fijo) {
  const esEdicion = modal.modo === 'editar';
  const monedaBase = estado.datos.ajustes.monedaBase;
  const titulo = esEdicion ? 'Editar gasto fijo' : 'Nuevo gasto fijo';
  const textoBoton = esEdicion ? 'Guardar cambios' : 'Agregar gasto fijo';

  return `
    <dialog class="modal" id="modal-fijo" aria-labelledby="modal-fijo-titulo">
      <form class="form-gasto" id="form-fijo" novalidate>
        <header class="modal__cabecera">
          <div>
            <p class="modal__sobretitulo">Fijos del mes</p>
            <h2 class="modal__titulo" id="modal-fijo-titulo">${escaparHtml(titulo)}</h2>
          </div>
          <button type="button" class="boton boton--fantasma boton--icono" data-accion="cerrar-modal-fijo" aria-label="Cerrar">
            ${icono('cerrar')}
          </button>
        </header>

        <div class="modal__cuerpo">
          <div class="campos">
            <div class="campo campo--ancho">
              <label class="campo__etiqueta" for="fijo-nombre">Nombre</label>
              <input
                class="entrada"
                id="fijo-nombre"
                type="text"
                maxlength="120"
                autocomplete="off"
                placeholder="Ej: Alquiler"
                required
                autofocus
                value="${escaparHtml(fijo?.nombre ?? '')}"
                aria-describedby="error-nombre"
              />
              ${errorCampo('nombre')}
            </div>

            <div class="campo campo--ancho">
              <label class="campo__etiqueta" for="fijo-monto">Monto (${escaparHtml(monedaBase)})</label>
              <input
                class="entrada entrada--monto"
                id="fijo-monto"
                type="text"
                inputmode="decimal"
                autocomplete="off"
                placeholder="0,00"
                required
                value="${escaparHtml(fijo ? montoParaInput(fijo.monto) : '')}"
                aria-describedby="error-monto"
              />
              ${errorCampo('monto')}
            </div>
          </div>
          <p class="panel__detalle">Los gastos fijos se guardan en la moneda base. Cuentan en los indicadores del mes estén pagados o no.</p>
        </div>

        <footer class="modal__pie">
          <button type="button" class="boton boton--secundario" data-accion="cerrar-modal-fijo">Cancelar</button>
          <button type="submit" class="boton boton--primario">${textoBoton}</button>
        </footer>
      </form>
    </dialog>`;
}

function actualizarErrores(errores) {
  if (!dialogo) return;

  const mapa = errores ?? {};
  const firma = JSON.stringify(mapa);
  const hayCambio = firma !== firmaErrores;
  firmaErrores = firma;

  for (const parrafo of dialogo.querySelectorAll('[data-error]')) {
    parrafo.textContent = mapa[parrafo.dataset.error] ?? '';
  }

  for (const [campo, selector] of Object.entries(CONTROLES_ERROR)) {
    const control = dialogo.querySelector(selector);
    if (!control) continue;
    if (mapa[campo]) control.setAttribute('aria-invalid', 'true');
    else control.removeAttribute('aria-invalid');
  }

  if (!hayCambio) return;

  const primerCampo = ORDEN_CAMPOS.find((campo) => mapa[campo]);
  if (primerCampo) dialogo.querySelector(CONTROLES_ERROR[primerCampo])?.focus();
}

function desmontarModal() {
  if (!dialogo) return;

  const anterior = dialogo;
  const memoriaFoco = focoOrigen;
  dialogo = null;
  claveModal = null;
  firmaErrores = '';
  focoOrigen = null;

  if (anterior.open && anterior.isConnected) anterior.close();
  anterior.remove();
  restaurarFoco(document, memoriaFoco);
}

/** Sincroniza el DOM con el estado del modal de gasto fijo. */
export function renderModalFijo(estado) {
  const contenedor = document.getElementById('modales');
  if (!contenedor) return;

  const modal = estado.ui.modal?.tipo === 'fijo' ? estado.ui.modal : null;

  if (!modal) {
    desmontarModal();
    return;
  }

  const fijo = modal.modo === 'editar'
    ? estado.datos.meses[estado.ui.mes]?.gastosFijos?.find((item) => item.id === modal.id) ?? null
    : null;

  if (modal.modo === 'editar' && !fijo) {
    desmontarModal();
    return;
  }

  const clave = `${modal.modo}:${modal.id ?? ''}:${estado.ui.mes}`;

  if (clave !== claveModal || !dialogo || !dialogo.isConnected) {
    desmontarModal();
    contenedor.insertAdjacentHTML('beforeend', plantilla(estado, modal, fijo));
    dialogo = contenedor.querySelector('#modal-fijo');
    claveModal = clave;
    firmaErrores = '';
    actualizarErrores(modal.errores);
    focoOrigen = capturarFoco(document);
    if (dialogo && !dialogo.open) dialogo.showModal();
  } else {
    actualizarErrores(modal.errores);
  }
}
