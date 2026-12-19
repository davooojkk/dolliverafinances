/**
 * Modal accesible de alta/edición de ítems de plantilla (ingresos o gastos fijos).
 * Usa `<dialog>` nativo y delega los datos a app.js.
 */

import { MONEDAS_CURADAS } from '../../config.js';
import { montoParaInput } from '../../util/montos.js';
import { escaparHtml } from '../escapar.js';
import { capturarFoco, restaurarFoco } from '../foco.js';
import { icono } from '../iconos.js';

let dialogo = null;
let claveModal = null;
let firmaErrores = '';
let focoOrigen = null;

function nombreMoneda(codigo) {
  const moneda = MONEDAS_CURADAS.find((item) => item.codigo === codigo);
  return moneda ? `${codigo} · ${moneda.nombre}` : codigo;
}

function errorCampo(campo) {
  return `<p class="campo__error" id="error-${campo}" data-error="${campo}" role="alert"></p>`;
}

function plantilla(estado, modal, item) {
  const { ajustes } = estado.datos;
  const esIngreso = modal.tipo === 'plantilla-ingreso';
  const esEdicion = modal.modo === 'editar';
  const titulo = esIngreso
    ? (esEdicion ? 'Editar ingreso de plantilla' : 'Nuevo ingreso de plantilla')
    : (esEdicion ? 'Editar gasto fijo de plantilla' : 'Nuevo gasto fijo de plantilla');

  const monedaSeleccionada = item?.moneda ?? ajustes.monedaBase;
  const monedas = ajustes.monedas.filter(
    (moneda) => moneda.activa || moneda.codigo === monedaSeleccionada,
  );
  const opcionesMonedas = monedas.map((moneda) => `
    <option value="${escaparHtml(moneda.codigo)}"${moneda.codigo === monedaSeleccionada ? ' selected' : ''}>${escaparHtml(nombreMoneda(moneda.codigo))}${moneda.activa ? '' : ' (inactiva)'}</option>`).join('');

  const campoMoneda = esIngreso
    ? `
      <div class="campo campo--ancho">
        <label class="campo__etiqueta" for="plantilla-moneda">Moneda</label>
        <select class="entrada" id="plantilla-moneda" aria-describedby="error-moneda">${opcionesMonedas}</select>
        ${errorCampo('moneda')}
      </div>`
    : '';

  return `
    <dialog class="modal" id="modal-plantilla" aria-labelledby="modal-plantilla-titulo">
      <form class="form-gasto" id="form-plantilla" data-tipo="${esIngreso ? 'ingreso' : 'fijo'}" novalidate>
        <header class="modal__cabecera">
          <div>
            <p class="modal__sobretitulo">Plantilla</p>
            <h2 class="modal__titulo" id="modal-plantilla-titulo">${escaparHtml(titulo)}</h2>
          </div>
          <button type="button" class="boton boton--fantasma boton--icono" data-accion="cerrar-modal-plantilla" aria-label="Cerrar">
            ${icono('cerrar')}
          </button>
        </header>

        <div class="modal__cuerpo">
          <div class="campos">
            <div class="campo campo--ancho">
              <label class="campo__etiqueta" for="plantilla-nombre">Nombre</label>
              <input
                class="entrada"
                id="plantilla-nombre"
                type="text"
                maxlength="120"
                autocomplete="off"
                placeholder="${esIngreso ? 'Ej: Sueldo' : 'Ej: Alquiler'}"
                required
                autofocus
                value="${escaparHtml(item?.nombre ?? '')}"
                aria-describedby="error-nombre"
              />
              ${errorCampo('nombre')}
            </div>

            <div class="campo campo--ancho">
              <label class="campo__etiqueta" for="plantilla-monto">Monto${esIngreso ? '' : ` (${escaparHtml(ajustes.monedaBase)})`}</label>
              <input
                class="entrada entrada--monto"
                id="plantilla-monto"
                type="text"
                inputmode="decimal"
                autocomplete="off"
                placeholder="0,00"
                required
                value="${escaparHtml(item ? montoParaInput(item.monto) : '')}"
                aria-describedby="error-monto"
              />
              ${errorCampo('monto')}
            </div>

            ${campoMoneda}
          </div>
          <p class="panel__detalle">Se usa al crear un mes nuevo. Editar la plantilla no modifica meses ya creados.</p>
        </div>

        <footer class="modal__pie">
          <button type="button" class="boton boton--secundario" data-accion="cerrar-modal-plantilla">Cancelar</button>
          <button type="submit" class="boton boton--primario">${esEdicion ? 'Guardar cambios' : 'Agregar a plantilla'}</button>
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

  const controles = {
    nombre: '#plantilla-nombre',
    monto: '#plantilla-monto',
    moneda: '#plantilla-moneda',
  };
  for (const [campo, selector] of Object.entries(controles)) {
    const control = dialogo.querySelector(selector);
    if (!control) continue;
    if (mapa[campo]) control.setAttribute('aria-invalid', 'true');
    else control.removeAttribute('aria-invalid');
  }

  if (!hayCambio) return;

  const primerCampo = ['nombre', 'monto', 'moneda'].find((campo) => mapa[campo]);
  if (primerCampo) dialogo.querySelector(controles[primerCampo])?.focus();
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

/** Sincroniza el DOM con el estado del modal de plantilla. */
export function renderModalPlantilla(estado) {
  const contenedor = document.getElementById('modales');
  if (!contenedor) return;

  const tipoModal = estado.ui.modal?.tipo;
  const modal = tipoModal === 'plantilla-ingreso' || tipoModal === 'plantilla-fijo'
    ? estado.ui.modal
    : null;

  if (!modal) {
    desmontarModal();
    return;
  }

  const esIngreso = modal.tipo === 'plantilla-ingreso';
  const lista = esIngreso
    ? estado.datos.ajustes.plantillaIngresos ?? []
    : estado.datos.ajustes.plantillaFijos ?? [];
  const item = modal.modo === 'editar'
    ? lista.find((elemento) => elemento.id === modal.id) ?? null
    : null;

  if (modal.modo === 'editar' && !item) {
    desmontarModal();
    return;
  }

  const clave = `${modal.modo}:${modal.tipo}:${modal.id ?? ''}`;

  if (clave !== claveModal || !dialogo || !dialogo.isConnected) {
    desmontarModal();
    contenedor.insertAdjacentHTML('beforeend', plantilla(estado, modal, item));
    dialogo = contenedor.querySelector('#modal-plantilla');
    claveModal = clave;
    firmaErrores = '';
    actualizarErrores(modal.errores);
    focoOrigen = capturarFoco(document);
    if (dialogo && !dialogo.open) dialogo.showModal();
  } else {
    actualizarErrores(modal.errores);
  }
}
