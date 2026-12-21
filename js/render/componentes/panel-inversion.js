/**
 * Panel de inversión del mes: datos en grilla 2×2, regla global, override
 * por mes e invertido manual. Se muestra en la vista Mes cuando hay datos.
 */

import { montoParaInput } from '../../util/montos.js';
import { escaparHtml } from '../escapar.js';
import { formatearMonto, formatearTasa } from '../formato.js';

/** Monto con signo menos real para que la diferencia no dependa del color. */
function montoConSigno(valor, moneda) {
  if (valor < 0) return `−${formatearMonto(Math.abs(valor), moneda)}`;
  return formatearMonto(valor, moneda);
}

function textoRegla(regla, monedaBase) {
  if (regla?.tipo === 'porcentaje') {
    return `${formatearTasa(regla.valor)} % de los ingresos recurrentes`;
  }
  return `${formatearMonto(regla?.valor ?? 0, monedaBase)} por mes`;
}

function datoInversion({ etiqueta, valor, moneda, detalle = '', claseValor = '' }) {
  return `
    <div class="inversion-dato">
      <dt class="inversion-dato__etiqueta">${escaparHtml(etiqueta)}</dt>
      <dd class="inversion-dato__valor cifra${claseValor ? ` ${claseValor}` : ''}">${montoConSigno(valor, moneda)}</dd>
      ${detalle ? `<dd class="inversion-dato__detalle">${detalle}</dd>` : ''}
    </div>`;
}

export function renderPanelInversion(estado) {
  const { ajustes, meses } = estado.datos;
  const clave = estado.ui.mes;
  const mes = meses[clave];
  if (!mes) return '';

  const { indicadores } = estado.derivado.mes;
  const moneda = ajustes.monedaBase;
  const override = mes.inversion?.reglaOverride ?? null;
  const modo = override ? override.tipo : 'global';
  const reglaGlobal = ajustes.reglaInversion;

  const valorOverride = !override
    ? ''
    : override.tipo === 'fijo'
      ? montoParaInput(override.valor)
      : formatearTasa(override.valor);

  const etiquetaValor = modo === 'global'
    ? 'Valor de la regla'
    : override.tipo === 'fijo'
      ? `Valor (${moneda})`
      : 'Valor (%)';

  const placeholderValor = modo === 'global'
    ? 'Usá la regla global'
    : override.tipo === 'fijo'
      ? '0,00'
      : '0';

  const opcion = (valor, etiqueta) => `<option value="${valor}"${modo === valor ? ' selected' : ''}>${escaparHtml(etiqueta)}</option>`;

  const claseDiferencia = indicadores.diferenciaInversion > 0
    ? 'texto-positivo'
    : indicadores.diferenciaInversion < 0
      ? 'texto-negativo'
      : '';

  const datos = [
    datoInversion({
      etiqueta: 'Base de inversión',
      valor: indicadores.baseInversion,
      moneda,
      detalle: 'Ingresos recurrentes',
    }),
    datoInversion({
      etiqueta: 'Deberíamos invertir',
      valor: indicadores.deberiaInvertir,
      moneda,
      detalle: escaparHtml(textoRegla(indicadores.reglaInversion, moneda)),
    }),
    datoInversion({
      etiqueta: 'Invertido',
      valor: indicadores.invertido,
      moneda,
    }),
    datoInversion({
      etiqueta: 'Diferencia',
      valor: indicadores.diferenciaInversion,
      moneda,
      detalle: 'Invertido − debería',
      claseValor: claseDiferencia,
    }),
  ].join('');

  return `
    <section class="tarjeta panel-inversion" aria-labelledby="titulo-inversion">
      <h2 class="panel__titulo" id="titulo-inversion">Inversión del mes</h2>

      <dl class="inversion-datos">${datos}</dl>

      <hr class="inversion-separador" />

      <div class="inversion-controles">
        <div class="campo campo--compacto">
          <label class="campo__etiqueta" for="regla-mes-modo">Regla de este mes</label>
          <select class="entrada" id="regla-mes-modo" data-regla-mes-modo>
            ${opcion('global', `Usar regla global (${textoRegla(reglaGlobal, moneda)})`)}
            ${opcion('porcentaje', 'Porcentaje de ingresos recurrentes')}
            ${opcion('fijo', 'Monto fijo mensual')}
          </select>
        </div>

        <div class="campo campo--compacto">
          <label class="campo__etiqueta" for="regla-mes-valor">${escaparHtml(etiquetaValor)}</label>
          <input
            class="entrada entrada--monto"
            id="regla-mes-valor"
            data-regla-mes-valor
            type="text"
            inputmode="decimal"
            autocomplete="off"
            ${modo === 'global' ? 'disabled' : ''}
            placeholder="${escaparHtml(placeholderValor)}"
            value="${escaparHtml(valorOverride)}"
          />
        </div>

        <div class="campo campo--compacto">
          <label class="campo__etiqueta" for="invertido-mes">Invertido este mes (${escaparHtml(moneda)})</label>
          <input
            class="entrada entrada--monto"
            id="invertido-mes"
            data-invertido-mes
            type="text"
            inputmode="decimal"
            autocomplete="off"
            placeholder="0,00"
            value="${escaparHtml(montoParaInput(indicadores.invertido))}"
          />
        </div>
      </div>

      <p class="inversion-nota">Regla global vigente: <strong>${escaparHtml(textoRegla(reglaGlobal, moneda))}</strong>. Cada mes puede usar su propia regla.</p>
    </section>`;
}
