/**
 * Modal accesible de alta/edición de gasto variable.
 * Usa `<dialog>` nativo (foco atrapado, Esc cierra) y delega los datos a app.js.
 * Las cotizaciones se ocultan por CSS cuando la moneda elegida es la base.
 */

import { MONEDA_TASAS, MONEDAS_CURADAS } from '../../config.js';
import { categoriasOrdenadas } from '../../calculos/agregados.js';
import { fechaEnMes } from '../../util/fechas.js';
import { montoParaInput } from '../../util/montos.js';
import { escaparHtml } from '../escapar.js';
import { capturarFoco, restaurarFoco } from '../foco.js';
import { formatearTasa } from '../formato.js';
import { icono } from '../iconos.js';

const CONTROLES_ERROR = {
  fecha: '#gasto-fecha',
  descripcion: '#gasto-descripcion',
  monto: '#gasto-monto',
  moneda: '#gasto-moneda',
  categoriaId: '#gasto-categoria',
};

const ORDEN_CAMPOS = ['fecha', 'descripcion', 'monto', 'moneda', 'categoriaId', 'tasas'];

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

function plantilla(estado, modal, gasto) {
  const { ajustes } = estado.datos;
  const esEdicion = modal.modo === 'editar';
  const monedaBase = ajustes.monedaBase;
  const monedaSeleccionada = gasto?.moneda ?? monedaBase;

  const categorias = categoriasOrdenadas(ajustes);
  const categoriasDisponibles = categorias.filter(
    (categoria) => !categoria.archivada || (gasto && categoria.id === gasto.categoriaId),
  );
  const categoriaSeleccionada = gasto?.categoriaId ?? categoriasDisponibles[0]?.id ?? '';

  const monedas = ajustes.monedas.filter(
    (moneda) => moneda.activa || moneda.codigo === monedaSeleccionada,
  );

  const tasas = gasto ? (gasto.tasas ?? ajustes.tasas.rates) : ajustes.tasas.rates;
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

  const opcionesCategorias = categoriasDisponibles.length > 0
    ? categoriasDisponibles.map((categoria) => opcion(
      categoria.id,
      categoria.archivada ? `${categoria.nombre} (archivada)` : categoria.nombre,
      categoria.id === categoriaSeleccionada,
    )).join('')
    : '<option value="" selected>Sin categorías disponibles</option>';

  const inputsTasas = codigosTasas.map((codigo) => `
    <div class="campo campo--compacto">
      <label class="campo__etiqueta" for="tasa-${escaparHtml(codigo)}">${escaparHtml(codigo)}</label>
      <input
        class="entrada"
        id="tasa-${escaparHtml(codigo)}"
        type="text"
        inputmode="decimal"
        autocomplete="off"
        data-tasa-codigo="${escaparHtml(codigo)}"
        value="${escaparHtml(valorTasa(tasas?.[codigo]))}"
        aria-describedby="error-tasas"
      />
    </div>`).join('');

  const titulo = esEdicion ? 'Editar gasto' : 'Nuevo gasto';
  const textoBoton = esEdicion ? 'Guardar cambios' : 'Agregar gasto';
  const fechaDefault = fechaEnMes(estado.ui.mes, new Date().getDate());
  const monedaEsBase = monedaSeleccionada === monedaBase;

  return `
    <dialog class="modal" id="modal-gasto" aria-labelledby="modal-gasto-titulo">
      <form class="form-gasto" id="form-gasto" novalidate>
        <header class="modal__cabecera">
          <div>
            <p class="modal__sobretitulo">${esEdicion ? 'Editar movimiento' : 'Nuevo movimiento'}</p>
            <h2 class="modal__titulo" id="modal-gasto-titulo">${titulo}</h2>
          </div>
          <button type="button" class="boton boton--fantasma boton--icono" data-accion="cerrar-modal-gasto" aria-label="Cerrar">
            ${icono('cerrar')}
          </button>
        </header>

        <div class="modal__cuerpo">
          <div class="campos">
            <div class="campo">
              <label class="campo__etiqueta" for="gasto-fecha">Fecha</label>
              <input
                class="entrada"
                id="gasto-fecha"
                type="date"
                required
                autocomplete="off"
                value="${escaparHtml(gasto?.fecha ?? fechaDefault)}"
                aria-describedby="error-fecha"
              />
              ${errorCampo('fecha')}
            </div>

            <div class="campo">
              <label class="campo__etiqueta" for="gasto-monto">Monto</label>
              <input
                class="entrada entrada--monto"
                id="gasto-monto"
                type="text"
                inputmode="decimal"
                autocomplete="off"
                placeholder="0,00"
                required
                value="${escaparHtml(gasto ? montoParaInput(gasto.monto) : '')}"
                aria-describedby="error-monto"
              />
              ${errorCampo('monto')}
            </div>

            <div class="campo campo--ancho">
              <label class="campo__etiqueta" for="gasto-descripcion">Descripción</label>
              <input
                class="entrada"
                id="gasto-descripcion"
                type="text"
                maxlength="120"
                autocomplete="off"
                placeholder="Ej: Compras supermercado"
                required
                autofocus
                value="${escaparHtml(gasto?.descripcion ?? '')}"
                aria-describedby="error-descripcion"
              />
              ${errorCampo('descripcion')}
            </div>

            <div class="campo">
              <label class="campo__etiqueta" for="gasto-categoria">Categoría</label>
              <select
                class="entrada"
                id="gasto-categoria"
                required
                aria-describedby="error-categoriaId"
              >${opcionesCategorias}</select>
              ${errorCampo('categoriaId')}
            </div>

            <div class="campo">
              <label class="campo__etiqueta" for="gasto-moneda">Moneda</label>
              <select
                class="entrada"
                id="gasto-moneda"
                required
                aria-describedby="error-moneda"
              >${opcionesMonedas}</select>
              ${errorCampo('moneda')}
            </div>
          </div>

          <fieldset class="cotizaciones-gasto" id="cotizaciones-gasto"${monedaEsBase ? ' hidden' : ''}>
            <legend class="cotizaciones-gasto__titulo">Cotizaciones (1 USD =)</legend>
            <p class="cotizaciones-gasto__ayuda">
              Se guardan con este gasto. Si la moneda es la base no se usan.
            </p>
            <div class="campos campos--tasas">${inputsTasas}</div>
            ${errorCampo('tasas')}
          </fieldset>
        </div>

        <footer class="modal__pie">
          <button type="button" class="boton boton--secundario" data-accion="cerrar-modal-gasto">Cancelar</button>
          <button type="submit" class="boton boton--primario">${textoBoton}</button>
        </footer>
      </form>
    </dialog>`;
}

function actualizarErrores(errores) {
  if (!dialogo) return;

  const mapa = errores ?? {};
  const firma = JSON.stringify(mapa);
  const hayCambioDeErrores = firma !== firmaErrores;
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

  const controlesTasas = dialogo.querySelectorAll('[data-tasa-codigo]');
  for (const control of controlesTasas) {
    if (mapa.tasas) control.setAttribute('aria-invalid', 'true');
    else control.removeAttribute('aria-invalid');
  }

  if (!hayCambioDeErrores) return;

  const primerCampo = ORDEN_CAMPOS.find((campo) => mapa[campo]);
  if (!primerCampo) return;

  if (primerCampo === 'tasas') {
    (controlesTasas[0] ?? dialogo.querySelector('#gasto-moneda'))?.focus();
  } else {
    dialogo.querySelector(CONTROLES_ERROR[primerCampo])?.focus();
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
 * Sincroniza el DOM con el estado del modal de gasto.
 * Monta el diálogo si hace falta y actualiza solo los errores si ya está abierto.
 */
export function renderModalGasto(estado) {
  const contenedor = document.getElementById('modales');
  if (!contenedor) return;

  const modal = estado.ui.modal?.tipo === 'gasto' ? estado.ui.modal : null;

  if (!modal) {
    desmontarModal();
    return;
  }

  const gasto = modal.modo === 'editar'
    ? estado.datos.meses[estado.ui.mes]?.gastos.find((item) => item.id === modal.id) ?? null
    : null;

  if (modal.modo === 'editar' && !gasto) {
    desmontarModal();
    return;
  }

  const clave = `${modal.modo}:${modal.id ?? ''}:${estado.ui.mes}`;

  if (clave !== claveModal || !dialogo || !dialogo.isConnected) {
    desmontarModal();
    contenedor.insertAdjacentHTML('beforeend', plantilla(estado, modal, gasto));
    dialogo = contenedor.querySelector('#modal-gasto');
    claveModal = clave;
    firmaErrores = JSON.stringify(modal.errores ?? {});
    actualizarErrores(modal.errores);
    focoOrigen = capturarFoco(document);
    if (dialogo && !dialogo.open) dialogo.showModal();
  } else {
    actualizarErrores(modal.errores);
  }
}
