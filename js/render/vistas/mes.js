/**
 * Vista Mes: indicadores, gráfico presupuesto vs gastado, tabla por categoría
 * con presupuestos editables y sección imprimible del mes completo.
 */

import { montoParaInput } from '../../util/montos.js';
import { etiquetaMes } from '../../util/fechas.js';
import { cabeceraPagina } from '../componentes/cabecera-pagina.js';
import { estadoVacio } from '../componentes/estado-vacio.js';
import { destruirGraficoPresupuesto, montarGraficoPresupuesto } from '../componentes/grafico-presupuesto.js';
import { renderPanelInversion } from '../componentes/panel-inversion.js';
import { selectorMes } from '../componentes/selector-mes.js';
import { escaparHtml } from '../escapar.js';
import { capturarFoco, restaurarFoco } from '../foco.js';
import { formatearFecha, formatearMonto, formatearTasa } from '../formato.js';
import { icono } from '../iconos.js';

function botonNuevoGasto() {
  return `<button type="button" class="boton boton--primario" data-accion="abrir-nuevo-gasto">
    ${icono('mas')}<span>Nuevo gasto</span>
  </button>`;
}

function tarjetaIndicador({ etiqueta, valor, moneda, detalle = '', tono = 'neutro' }) {
  let claseValor = 'indicador__valor cifra';
  if (tono === 'signo') {
    if (valor > 0) claseValor += ' indicador__valor--positivo';
    else if (valor < 0) claseValor += ' indicador__valor--negativo';
  }

  return `
    <article class="indicador">
      <h3 class="indicador__etiqueta">${escaparHtml(etiqueta)}</h3>
      <p class="${claseValor}">${formatearMonto(valor, moneda)}</p>
      ${detalle ? `<p class="indicador__detalle">${detalle}</p>` : ''}
    </article>`;
}

function bloqueIndicadores(indicadores, moneda) {
  const detalleRegla = indicadores.reglaInversion?.tipo === 'porcentaje'
    ? `${formatearTasa(indicadores.reglaInversion.valor)} % de los ingresos recurrentes`
    : 'Monto fijo mensual';

  const detalleIngresos = `Recurrente ${escaparHtml(formatearMonto(indicadores.ingresosRecurrentes, moneda))} · Extra ${escaparHtml(formatearMonto(indicadores.ingresosExtra, moneda))}`;

  const tarjetas = [
    tarjetaIndicador({
      etiqueta: 'Ingresos',
      valor: indicadores.ingresos,
      moneda,
      detalle: detalleIngresos,
    }),
    tarjetaIndicador({ etiqueta: 'Gastos fijos', valor: indicadores.gastosFijos, moneda }),
    tarjetaIndicador({ etiqueta: 'Gastos variables', valor: indicadores.gastosVariables, moneda }),
    tarjetaIndicador({ etiqueta: 'Gasto total', valor: indicadores.gastoTotal, moneda }),
    tarjetaIndicador({
      etiqueta: 'Sobrante',
      valor: indicadores.sobrante,
      moneda,
      detalle: 'Ingresos − gasto total',
      tono: 'signo',
    }),
    tarjetaIndicador({
      etiqueta: 'Deberíamos invertir',
      valor: indicadores.deberiaInvertir,
      moneda,
      detalle: escaparHtml(detalleRegla),
    }),
    tarjetaIndicador({
      etiqueta: 'Invertido',
      valor: indicadores.invertido,
      moneda,
      detalle: 'Monto manual del mes',
    }),
    tarjetaIndicador({
      etiqueta: 'Diferencia',
      valor: indicadores.diferenciaInversion,
      moneda,
      detalle: 'Invertido − debería',
      tono: 'signo',
    }),
    tarjetaIndicador({
      etiqueta: 'Para gastar',
      valor: indicadores.paraGastar,
      moneda,
      detalle: 'Sobrante − invertido',
      tono: 'signo',
    }),
  ].join('');

  return `<div class="indicadores" aria-label="Indicadores del mes">${tarjetas}</div>`;
}

function filaCategoria(fila, monedaBase) {
  const color = /^#[0-9a-f]{6}$/i.test(fila.color ?? '') ? fila.color : '#94a3b8';

  return `
    <tr class="${fila.excedida ? 'fila--excedida' : ''}">
      <th scope="row" class="tabla__categoria">
        <span class="punto-color" style="--color-punto: ${color}" aria-hidden="true"></span>
        <span class="tabla__nombre-categoria">${escaparHtml(fila.nombre)}</span>
        ${fila.excedida ? '<span class="etiqueta etiqueta--peligro">Excedido</span>' : ''}
      </th>
      <td class="tabla__num">
        <input
          class="entrada entrada--monto entrada--compacta"
          type="text"
          inputmode="decimal"
          autocomplete="off"
          data-presupuesto="${escaparHtml(fila.id)}"
          aria-label="Presupuesto de ${escaparHtml(fila.nombre)} en ${escaparHtml(monedaBase)}"
          value="${montoParaInput(fila.presupuesto)}"
        />
      </td>
      <td class="tabla__num cifra">${formatearMonto(fila.gastado, monedaBase)}</td>
      <td class="tabla__num cifra ${fila.diferencia < 0 ? 'texto-negativo' : ''}">${formatearMonto(fila.diferencia, monedaBase)}</td>
    </tr>`;
}

function bloquePresupuesto(filas, totales, monedaBase) {
  const hayExcedidas = filas.some((fila) => fila.excedida);
  const cuerpo = filas.length > 0
    ? filas.map((fila) => filaCategoria(fila, monedaBase)).join('')
    : '<tr><td colspan="4" class="tabla__vacia">No hay categorías para mostrar.</td></tr>';

  return `
    <div class="tabla-envoltura">
      <table class="tabla tabla--presupuesto">
        <caption class="solo-lectores">Presupuesto, gastado y diferencia por categoría en ${escaparHtml(monedaBase)}</caption>
        <thead>
          <tr>
            <th scope="col">Categoría</th>
            <th scope="col" class="tabla__num">Presupuesto (${escaparHtml(monedaBase)})</th>
            <th scope="col" class="tabla__num">Gastado</th>
            <th scope="col" class="tabla__num">Diferencia</th>
          </tr>
        </thead>
        <tbody>${cuerpo}</tbody>
        <tfoot>
          <tr>
            <th scope="row">Total</th>
            <td class="tabla__num cifra">${formatearMonto(totales.presupuesto, monedaBase)}</td>
            <td class="tabla__num cifra">${formatearMonto(totales.gastado, monedaBase)}</td>
            <td class="tabla__num cifra ${totales.diferencia < 0 ? 'texto-negativo' : ''}">${formatearMonto(totales.diferencia, monedaBase)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
    ${hayExcedidas ? `<p class="nota-alerta">${icono('mes')}<span>Las filas resaltadas superaron su presupuesto.</span></p>` : ''}`;
}

function construirImprimible(estado, nombreMes) {
  const { ajustes } = estado.datos;
  const { indicadores, filas, totales, gastos } = estado.derivado.mes;
  const moneda = ajustes.monedaBase;
  const nombresCategorias = new Map(ajustes.categorias.map((categoria) => [categoria.id, categoria.nombre]));

  const filasIndicadores = [
    ['Ingresos', indicadores.ingresos],
    ['Gastos fijos', indicadores.gastosFijos],
    ['Gastos variables', indicadores.gastosVariables],
    ['Gasto total', indicadores.gastoTotal],
    ['Sobrante', indicadores.sobrante],
    ['Deberíamos invertir', indicadores.deberiaInvertir],
    ['Invertido', indicadores.invertido],
    ['Diferencia de inversión', indicadores.diferenciaInversion],
    ['Para gastar', indicadores.paraGastar],
  ].map(([etiqueta, valor]) => `
    <tr>
      <th scope="row">${escaparHtml(etiqueta)}</th>
      <td class="tabla__num">${formatearMonto(valor, moneda)}</td>
    </tr>`).join('');

  const filasCategorias = filas.map((fila) => `
    <tr class="${fila.excedida ? 'fila--excedida' : ''}">
      <th scope="row">${escaparHtml(fila.nombre)}${fila.excedida ? ' (excedido)' : ''}</th>
      <td class="tabla__num">${formatearMonto(fila.presupuesto, moneda)}</td>
      <td class="tabla__num">${formatearMonto(fila.gastado, moneda)}</td>
      <td class="tabla__num">${formatearMonto(fila.diferencia, moneda)}</td>
    </tr>`).join('');

  const filasGastos = gastos.length > 0
    ? gastos.map((gasto) => `
      <tr>
        <td>${formatearFecha(gasto.fecha)}</td>
        <td>${escaparHtml(gasto.descripcion)}</td>
        <td>${escaparHtml(nombresCategorias.get(gasto.categoriaId) ?? 'Sin categoría')}</td>
        <td class="tabla__num">${formatearMonto(gasto.monto, gasto.moneda)} (${escaparHtml(gasto.moneda)})</td>
        <td class="tabla__num">${formatearMonto(gasto.montoBase, moneda)}</td>
      </tr>`).join('')
    : '<tr><td colspan="5">Sin gastos variables en el mes.</td></tr>';

  return `
    <section class="imprimible">
      <header class="imprimible__cabecera">
        <div>
          <p class="imprimible__marca">dollivera · finances</p>
          <h1 class="imprimible__titulo">Resumen de ${escaparHtml(nombreMes)}</h1>
        </div>
        <p class="imprimible__moneda">Moneda base: <strong>${escaparHtml(moneda)}</strong></p>
      </header>

      <h2 class="imprimible__subtitulo">Indicadores</h2>
      <table class="tabla-imprimible">
        <tbody>${filasIndicadores}</tbody>
      </table>

      <h2 class="imprimible__subtitulo">Presupuesto por categoría</h2>
      <table class="tabla-imprimible">
        <thead>
          <tr>
            <th scope="col">Categoría</th>
            <th scope="col" class="tabla__num">Presupuesto</th>
            <th scope="col" class="tabla__num">Gastado</th>
            <th scope="col" class="tabla__num">Diferencia</th>
          </tr>
        </thead>
        <tbody>
          ${filasCategorias}
          <tr class="imprimible__total">
            <th scope="row">Total</th>
            <td class="tabla__num">${formatearMonto(totales.presupuesto, moneda)}</td>
            <td class="tabla__num">${formatearMonto(totales.gastado, moneda)}</td>
            <td class="tabla__num">${formatearMonto(totales.diferencia, moneda)}</td>
          </tr>
        </tbody>
      </table>

      <h2 class="imprimible__subtitulo">Gastos variables del mes</h2>
      <table class="tabla-imprimible">
        <thead>
          <tr>
            <th scope="col">Fecha</th>
            <th scope="col">Descripción</th>
            <th scope="col">Categoría</th>
            <th scope="col" class="tabla__num">Monto</th>
            <th scope="col" class="tabla__num">En base (${escaparHtml(moneda)})</th>
          </tr>
        </thead>
        <tbody>${filasGastos}</tbody>
      </table>
    </section>`;
}

export function renderVistaMes(contenedor, estado) {
  destruirGraficoPresupuesto();
  const memoriaFoco = capturarFoco(contenedor);

  const { ajustes } = estado.datos;
  const clave = estado.ui.mes;
  const nombreMes = etiquetaMes(clave);
  const monedaBase = ajustes.monedaBase;
  const derivadoMes = estado.derivado.mes;

  const cabecera = cabeceraPagina({
    id: 'titulo-mes',
    titulo: 'Mes',
    descripcion: `Resumen y presupuesto de ${escaparHtml(nombreMes)} en <strong>${escaparHtml(monedaBase)}</strong>.`,
    control: selectorMes(clave),
    acciones: derivadoMes.existe
      ? `<button type="button" class="boton boton--secundario" data-accion="imprimir-mes">
          ${icono('imprimir')}<span>Imprimir</span>
        </button>`
      : '',
  });

  if (!derivadoMes.existe) {
    contenedor.innerHTML = `
      <section class="vista vista--pantalla" aria-labelledby="titulo-mes">
        ${cabecera}
        <div class="tarjeta">
          ${estadoVacio({
            icono: 'mes',
            titulo: `Sin datos en ${nombreMes}`,
            detalle: 'Cargá el primer gasto o ingreso del mes para ver los indicadores, el presupuesto por categoría y el avance de la inversión.',
            acciones: `${botonNuevoGasto()}
              <button type="button" class="boton boton--secundario" data-accion="cambiar-vista" data-vista="ingresos">Cargar ingresos</button>`,
          })}
        </div>
      </section>`;
    restaurarFoco(contenedor, memoriaFoco);
    return;
  }

  const { indicadores, filas, totales } = derivadoMes;
  const filasConDatos = filas.filter((fila) => fila.presupuesto > 0 || fila.gastado > 0);
  const bloqueGrafico = filasConDatos.length > 0
    ? `<div class="grafico-presupuesto">
        <canvas id="grafico-presupuesto" role="img" aria-label="Gráfico de barras: presupuesto versus gastado por categoría en ${escaparHtml(monedaBase)}"></canvas>
      </div>`
    : '<p class="grafico-vacio">Cargá presupuestos o gastos para ver la comparación por categoría.</p>';

  contenedor.innerHTML = `
    <section class="vista vista--pantalla" aria-labelledby="titulo-mes">
      ${cabecera}

      ${bloqueIndicadores(indicadores, monedaBase)}

      ${renderPanelInversion(estado)}

      <div class="mes-paneles">
        <section class="tarjeta panel-grafico" aria-labelledby="titulo-grafico">
          <h2 class="panel__titulo" id="titulo-grafico">Presupuesto vs gastado</h2>
          ${bloqueGrafico}
        </section>

        <section class="tarjeta panel-tabla" aria-labelledby="titulo-presupuesto">
          <h2 class="panel__titulo" id="titulo-presupuesto">Presupuesto por categoría</h2>
          ${bloquePresupuesto(filas, totales, monedaBase)}
        </section>
      </div>

      <footer class="pie-mes">
        <div class="pie-mes__texto">
          <h2 class="pie-mes__titulo">Eliminar mes</h2>
          <p>Se borran los movimientos, gastos fijos y presupuestos de ${escaparHtml(nombreMes)}. No se puede deshacer.</p>
        </div>
        <button
          type="button"
          class="boton boton--peligro-fantasma"
          data-accion="abrir-modal-eliminar-mes"
          aria-label="Eliminar mes ${escaparHtml(nombreMes)}"
        >
          ${icono('basura')}<span>Eliminar mes</span>
        </button>
      </footer>
    </section>

    ${construirImprimible(estado, nombreMes)}`;

  if (filasConDatos.length > 0) {
    const canvas = contenedor.querySelector('#grafico-presupuesto');
    montarGraficoPresupuesto(canvas, filas, monedaBase);
  }

  restaurarFoco(contenedor, memoriaFoco);
}
