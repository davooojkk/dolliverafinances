/**
 * Panel de inversión del mes: regla global, override por mes e invertido manual.
 * Se muestra en la vista Mes cuando el mes tiene datos.
 */

import { montoParaInput } from '../../util/montos.js';
import { escaparHtml } from '../escapar.js';
import { formatearMonto, formatearTasa } from '../formato.js';

function textoRegla(regla, monedaBase) {
  if (regla?.tipo === 'porcentaje') {
    return `${formatearTasa(regla.valor)} % de los ingresos recurrentes`;
  }
  return `${formatearMonto(regla?.valor ?? 0, monedaBase)} por mes`;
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

  const claseDiferencia = indicadores.diferenciaInversion < 0 ? 'texto-negativo' : '';

  return `
    <section class="tarjeta panel-inversion" aria-labelledby="titulo-inversion">
      <div>
        <h2 class="panel__titulo" id="titulo-inversion">Inversión del mes</h2>
        <p class="panel__detalle">
          Base de inversión (ingresos recurrentes):
          <strong class="cifra">${formatearMonto(indicadores.baseInversion, moneda)}</strong>
          · Regla global: ${escaparHtml(textoRegla(reglaGlobal, moneda))}
        </p>
      </div>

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

      <p class="inversion-resumen">
        Deberíamos invertir: <strong class="cifra">${formatearMonto(indicadores.deberiaInvertir, moneda)}</strong>
        · Diferencia: <strong class="cifra ${claseDiferencia}">${formatearMonto(indicadores.diferenciaInversion, moneda)}</strong>
        · Para gastar: <strong class="cifra">${formatearMonto(indicadores.paraGastar, moneda)}</strong>
      </p>
    </section>`;
}
