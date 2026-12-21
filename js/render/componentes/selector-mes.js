/**
 * Selector de mes compartido por las vistas que usan mes.
 * Chip con icono decorativo, etiqueta visible e input nativo `type="month"`.
 */

import { escaparHtml } from '../escapar.js';
import { icono } from '../iconos.js';

/** Devuelve el chip del selector de mes con el valor recibido. */
export function selectorMes(mes) {
  return `
    <div class="selector-cabecera selector-mes" id="selector-mes">
      ${icono('calendario', 'selector-cabecera__icono')}
      <label class="selector-cabecera__etiqueta" for="campo-mes">Mes</label>
      <input
        class="selector-cabecera__campo"
        type="month"
        id="campo-mes"
        data-campo="mes"
        autocomplete="off"
        value="${escaparHtml(mes)}"
      />
    </div>`;
}
