/**
 * Modal accesible de alta/edición de ingreso (recurrente o extra).
 * Usa `<dialog>` nativo y delega los datos a app.js.
 */

import { MONEDA_TASAS, MONEDAS_CURADAS } from '../../config.js';
import { fechaEnMes } from '../../util/fechas.js';
import { montoParaInput } from '../../util/montos.js';
import { escaparHtml } from '../escapar.js';
import { capturarFoco, restaurarFoco } from '../foco.js';
import { formatearTasa } from '../formato.js';
import { icono } from '../iconos.js';

const CAMPOS_BASE = ['fecha', 'monto', 'moneda', 'tasas'];

const CONTROLES_ERROR = {
  fecha: '#ingreso-fecha',
  monto: '#ingreso-monto',
  moneda: '#ingreso-moneda',
};

let dialogo = null;
let claveModal = null;
let firmaErrores = '';
let focoOrigen = null;

function nombreMoneda(codigo) {
  const moneda = MONEDAS_CURADAS.find((item) => item.codigo === codigo);
  return moneda ? `${codigo} · ${moneda.nombre}` : codigo;
}

function opcion(valor, etiqueta, seleccionada, extra = '') {
  return `<option value="${escaparHtml(valor)}"${seleccionada ? ' selected' : ''}${extra}>${escaparHtml(etiqueta)}</option>`;
}

function errorCampo(campo) {
  return `<p class="campo__error" id="error-${campo}" data-error="${campo}" role="alert"></p>`;
}

function valorTasa(valor) {
  return Number.isFinite(valor) ? formatearTasa(valor) : '';
}

function nombreCampoTexto(clase) {
  return clase === 'recurrente' ? 'nombre' : 'descripcion';
}

function plantilla(estado, modal, movimiento) {
  const { ajustes } = estado.datos;
  const esEdicion = modal.modo === 'editar';
  const esRecurrente = modal.clase === 'recurrente';
  const campoTexto = nombreCampoTexto(modal.clase);
  const monedaBase = ajustes.monedaBase;
  const monedaSeleccionada = movimiento?.moneda ?? monedaBase;
  const fechaDefault = fechaEnMes(estado.ui.mes, new Date().getDate());
  const monedaEsBase = monedaSeleccionada === monedaBase;

  const monedas = ajustes.monedas.filter(
    (moneda) => moneda.activa || moneda.codigo === monedaSeleccionada,
  );

  const tasas = movimiento ? (movimiento.tasas ?? ajustes.tasas.rates) : ajustes.tasas.rates;
  const codigosMonedas = ajustes.monedas.map((moneda) => moneda.codigo);
  const codigosTasas = [...new Set([
    ...monedas.map((moneda) => moneda.codigo),
    monedaSeleccionada,
    monedaBase,
  ])].filter((codigo) => codigo !== MONEDA_TASAS && codigosMonedas.includes(codigo));

  const opcionesMonedas = monedas.map((moneda) => opcion(
    moneda.codigo,
    moneda.activa ? nombreMoneda(moneda.codigo) : `${nombreMoneda(moneda.codigo)} (inactiva)`,
    moneda.codigo === monedaSeleccionada,
    moneda.codigo === monedaBase ? ' data-base="si"' : '',
  )).join('');

  const inputsTasas = codigosTasas.map((codigo) => `
    <div class="campo campo--compacto">
      <label class="campo__etiqueta" for="ingreso-tasa-${escaparHtml(codigo)}">${escaparHtml(codigo)}</label>
      <input
        class="entrada"
        id="ingreso-tasa-${escaparHtml(codigo)}"
        type="text"
        inputmode="decimal"
        autocomplete="off"
        data-tasa-codigo="${escaparHtml(codigo)}"
        value="${escaparHtml(valorTasa(tasas?.[codigo]))}"
        aria-describedby="error-tasas"
      />
    </div>`).join('');

  const titulo = `${esEdicion ? 'Editar' : 'Nuevo'} ingreso ${esRecurrente ? 'recurrente' : 'extra'}`;
  const textoBoton = esEdicion ? 'Guardar cambios' : 'Agregar ingreso';
  const valorTexto = movimiento?.[campoTexto] ?? '';

  const campoTextoHtml = `
    <div class="campo campo--ancho">
      <label class="campo__etiqueta" for="ingreso-${campoTexto}">${esRecurrente ? 'Nombre' : 'Descripción'}</label>
      <input
        class="entrada"
        id="ingreso-${campoTexto}"
        type="text"
        maxlength="120"
        autocomplete="off"
        placeholder="${esRecurrente ? 'Ej: Sueldo' : 'Ej: Freelance'}"
        required
        autofocus
        value="${escaparHtml(valorTexto)}"
        aria-describedby="error-${campoTexto}"
      />
      ${errorCampo(campoTexto)}
    </div>`;

  return `
    <dialog class="modal" id="modal-ingreso" aria-labelledby="modal-ingreso-titulo">
      <form class="form-gasto" id="form-ingreso" novalidate>
        <header class="modal__cabecera">
          <div>
            <p class="modal__sobretitulo">${esEdicion ? 'Editar movimiento' : 'Nuevo movimiento'}</p>
            <h2 class="modal__titulo" id="modal-ingreso-titulo">${escaparHtml(titulo)}</h2>
          </div>
          <button type="button" class="boton boton--fantasma boton--icono" data-accion="cerrar-modal-ingreso" aria-label="Cerrar">
            ${icono('cerrar')}
          </button>
        </header>

        <div class="modal__cuerpo">
          <div class="campos">
            <div class="campo">
              <label class="campo__etiqueta" for="ingreso-fecha">Fecha</label>
              <input
                class="entrada"
                id="ingreso-fecha"
                type="date"
                required
                autocomplete="off"
                value="${escaparHtml(movimiento?.fecha ?? fechaDefault)}"
                aria-describedby="error-fecha"
              />
              ${errorCampo('fecha')}
            </div>

            <div class="campo">
              <label class="campo__etiqueta" for="ingreso-monto">Monto</label>
              <input
                class="entrada entrada--monto"
                id="ingreso-monto"
                type="text"
                inputmode="decimal"
                autocomplete="off"
                placeholder="0,00"
                required
                value="${escaparHtml(movimiento ? montoParaInput(movimiento.monto) : '')}"
                aria-describedby="error-monto"
              />
              ${errorCampo('monto')}
            </div>

            ${campoTextoHtml}

            <div class="campo campo--ancho">
              <label class="campo__etiqueta" for="ingreso-moneda">Moneda</label>
              <select
                class="entrada"
                id="ingreso-moneda"
                required
                aria-describedby="error-moneda"
              >${opcionesMonedas}</select>
              ${errorCampo('moneda')}
            </div>
          </div>

          <fieldset class="cotizaciones-gasto" id="cotizaciones-ingreso"${monedaEsBase ? ' hidden' : ''}>
            <legend class="cotizaciones-gasto__titulo">Cotizaciones (1 USD =)</legend>
            <p class="cotizaciones-gasto__ayuda">
              Se guardan con este ingreso. Si la moneda es la base no se usan.
            </p>
            <div class="campos campos--tasas">${inputsTasas}</div>
            ${errorCampo('tasas')}
          </fieldset>
        </div>

        <footer class="modal__pie">
          <button type="button" class="boton boton--secundario" data-accion="cerrar-modal-ingreso">Cancelar</button>
          <button type="submit" class="boton boton--primario">${textoBoton}</button>
        </footer>
      </form>
    </dialog>`;
}

function ordenCampos(clase) {
  return ['fecha', nombreCampoTexto(clase), 'monto', 'moneda', 'tasas'];
}

function actualizarErrores(errores, clase) {
  if (!dialogo) return;

  const mapa = errores ?? {};
  const firma = JSON.stringify(mapa);
  const hayCambioDeErrores = firma !== firmaErrores;
  firmaErrores = firma;

  for (const parrafo of dialogo.querySelectorAll('[data-error]')) {
    parrafo.textContent = mapa[parrafo.dataset.error] ?? '';
  }

  const controles = {
    ...CONTROLES_ERROR,
    [nombreCampoTexto(clase)]: clase === 'recurrente' ? '#ingreso-nombre' : '#ingreso-descripcion',
  };

  for (const [campo, selector] of Object.entries(controles)) {
    const control = dialogo.querySelector(selector);
    if (!control) continue;
    if (mapa[campo]) control.setAttribute('aria-invalid', 'true');
    else control.removeAttribute('aria-invalid');
  }

  const controlesTasas = dialogo.querySelectorAll('[data-tasa-codigo]');
  for (const control of controlesTasas) {
    if (mapa.tasas) control.setAttribute('aria-invalid', 'true');
    else control.removeAttribute('aria-invalid');
  }

  if (!hayCambioDeErrores) return;

  const primerCampo = ordenCampos(clase).find((campo) => mapa[campo]);
  if (!primerCampo) return;

  if (primerCampo === 'tasas') {
    (controlesTasas[0] ?? dialogo.querySelector('#ingreso-moneda'))?.focus();
  } else {
    dialogo.querySelector(controles[primerCampo])?.focus();
  }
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

/**
 * Sincroniza el DOM con el estado del modal de ingreso.
 * Monta el diálogo si hace falta y actualiza solo los errores si ya está abierto.
 */
export function renderModalIngreso(estado) {
  const contenedor = document.getElementById('modales');
  if (!contenedor) return;

  const modal = estado.ui.modal?.tipo === 'ingreso' ? estado.ui.modal : null;

  if (!modal) {
    desmontarModal();
    return;
  }

  const coleccion = modal.clase === 'recurrente' ? 'ingresosRecurrentes' : 'ingresosExtra';
  const movimiento = modal.modo === 'editar'
    ? estado.datos.meses[estado.ui.mes]?.[coleccion]?.find((item) => item.id === modal.id) ?? null
    : null;

  if (modal.modo === 'editar' && !movimiento) {
    desmontarModal();
    return;
  }

  const clave = `${modal.modo}:${modal.clase}:${modal.id ?? ''}:${estado.ui.mes}`;

  if (clave !== claveModal || !dialogo || !dialogo.isConnected) {
    desmontarModal();
    contenedor.insertAdjacentHTML('beforeend', plantilla(estado, modal, movimiento));
    dialogo = contenedor.querySelector('#modal-ingreso');
    claveModal = clave;
    firmaErrores = JSON.stringify(modal.errores ?? {});
    actualizarErrores(modal.errores, modal.clase);
    focoOrigen = capturarFoco(document);
    if (dialogo && !dialogo.open) dialogo.showModal();
  } else {
    actualizarErrores(modal.errores, modal.clase);
  }
}
