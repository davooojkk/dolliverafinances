/**
 * Vista Mes: héroe «Para gastar», flujo contable, inversión integrada,
 * presupuesto editable por categoría, gráfico de apoyo e imprimible del mes.
 */

import { montoParaInput } from '../../util/montos.js';
import { etiquetaMes } from '../../util/fechas.js';
import { cabeceraPagina } from '../componentes/cabecera-pagina.js';
import { estadoVacio } from '../componentes/estado-vacio.js';
import { destruirGraficoPresupuesto, montarGraficoPresupuesto } from '../componentes/grafico-presupuesto.js';
import { renderPanelInversion } from '../componentes/panel-inversion.js';
import { selectorMes } from '../componentes/selector-mes.js';
import {
  fila,
  filaVacia,
  grupo,
  tabla,
  td,
  thColumna,
  thFila,
} from '../componentes/tabla.js';
import { escaparHtml } from '../escapar.js';
import { capturarFoco, restaurarFoco } from '../foco.js';
import { formatearFecha, formatearMonto } from '../formato.js';
import { icono } from '../iconos.js';

/** Monto con signo menos real para que el negativo no dependa del color. */
function montoConSigno(valor, moneda) {
  if (valor < 0) return `−${formatearMonto(Math.abs(valor), moneda)}`;
  return formatearMonto(valor, moneda);
}

function botonNuevoGasto() {
  return `<button type="button" class="boton boton--primario" data-accion="abrir-nuevo-gasto">
    ${icono('mas')}<span>Nuevo gasto</span>
  </button>`;
}

function bloqueHeroe(indicadores, moneda, nombreMes) {
  const excedido = indicadores.paraGastar < 0;

  return `
    <section class="tarjeta tarjeta--elevada heroe-mes" aria-labelledby="titulo-heroe">
      <h2 class="heroe-mes__etiqueta" id="titulo-heroe">Para gastar · ${escaparHtml(nombreMes)}</h2>
      <p class="heroe-mes__linea">
        <span class="heroe-mes__valor cifra${excedido ? ' heroe-mes__valor--negativo' : ''}">${montoConSigno(indicadores.paraGastar, moneda)}</span>
        ${excedido ? '<span class="etiqueta etiqueta--peligro heroe-mes__chip">Excedido</span>' : ''}
      </p>
      <p class="heroe-mes__pie">
        <span>Sobrante <strong class="cifra">${montoConSigno(indicadores.sobrante, moneda)}</strong></span>
        <span class="heroe-mes__separador" aria-hidden="true">·</span>
        <span>Invertido <strong class="cifra">${montoConSigno(indicadores.invertido, moneda)}</strong></span>
      </p>
    </section>`;
}

function bloqueFlujo(indicadores, moneda) {
  const filaFlujo = ({
    etiqueta,
    valor,
    detalle = '',
    prefijo = '',
    signo = false,
    clase = '',
  }) => {
    let claseValor = 'flujo__valor cifra';
    if (signo) {
      if (valor > 0) claseValor += ' flujo__valor--positivo';
      else if (valor < 0) claseValor += ' flujo__valor--negativo';
    }

    return `
      <div class="flujo__fila${clase ? ` ${clase}` : ''}">
        <dt class="flujo__etiqueta">
          ${escaparHtml(etiqueta)}
          ${detalle ? `<span class="flujo__detalle">${detalle}</span>` : ''}
        </dt>
        <dd class="${claseValor}">${prefijo}${montoConSigno(valor, moneda)}</dd>
      </div>`;
  };

  const detalleIngresos = `Recurrente ${escaparHtml(formatearMonto(indicadores.ingresosRecurrentes, moneda))} · Extra ${escaparHtml(formatearMonto(indicadores.ingresosExtra, moneda))}`;

  return `
    <section class="tarjeta panel-flujo" aria-labelledby="titulo-flujo">
      <h2 class="panel__titulo" id="titulo-flujo">Flujo del mes</h2>
      <dl class="flujo">
        ${filaFlujo({
          etiqueta: 'Ingresos',
          valor: indicadores.ingresos,
          detalle: detalleIngresos,
        })}
        ${filaFlujo({
          etiqueta: 'Gastos fijos',
          valor: indicadores.gastosFijos,
          prefijo: '−',
        })}
        ${filaFlujo({
          etiqueta: 'Gastos variables',
          valor: indicadores.gastosVariables,
          prefijo: '−',
        })}
        ${filaFlujo({
          etiqueta: 'Gasto total',
          valor: indicadores.gastoTotal,
          clase: 'flujo__fila--resultado',
        })}
        ${filaFlujo({
          etiqueta: 'Sobrante',
          valor: indicadores.sobrante,
          signo: true,
          clase: 'flujo__fila--resultado flujo__fila--final',
        })}
      </dl>
    </section>`;
}

function filaCategoria(filaPresupuesto, monedaBase) {
  const color = /^#[0-9a-f]{6}$/i.test(filaPresupuesto.color ?? '')
    ? filaPresupuesto.color
    : '#94a3b8';

  const categoria = `
    <span class="punto-color" style="--color-punto: ${color}" aria-hidden="true"></span>
    <span class="tabla__nombre-categoria">${escaparHtml(filaPresupuesto.nombre)}</span>
    ${filaPresupuesto.excedida ? '<span class="etiqueta etiqueta--peligro">Excedido</span>' : ''}`;

  const presupuesto = `
    <span class="presupuesto-celda">
      <input
        class="entrada entrada--monto entrada--presupuesto"
        type="text"
        inputmode="decimal"
        autocomplete="off"
        data-presupuesto="${escaparHtml(filaPresupuesto.id)}"
        aria-label="Presupuesto de ${escaparHtml(filaPresupuesto.nombre)} en ${escaparHtml(monedaBase)}"
        value="${montoParaInput(filaPresupuesto.presupuesto)}"
      />
      <span class="presupuesto-celda__moneda">${escaparHtml(monedaBase)}</span>
    </span>`;

  return fila(
    [
      thFila(categoria, { clase: 'tabla__categoria presupuesto-categoria' }),
      td(presupuesto, {
        etiqueta: `Presupuesto (${monedaBase})`,
        clase: 'tabla__num presupuesto-presupuesto',
      }),
      td(`<span class="cifra">${formatearMonto(filaPresupuesto.gastado, monedaBase)}</span>`, {
        etiqueta: 'Gastado',
        clase: 'tabla__num presupuesto-gastado',
      }),
      td(
        `<span class="cifra${filaPresupuesto.diferencia < 0 ? ' texto-negativo' : ''}">${montoConSigno(filaPresupuesto.diferencia, monedaBase)}</span>`,
        {
          etiqueta: 'Diferencia',
          clase: 'tabla__num presupuesto-diferencia',
        },
      ),
    ].join(''),
    { clase: filaPresupuesto.excedida ? 'fila--excedida' : '' },
  );
}

function bloquePresupuesto(filas, totales, monedaBase) {
  const hayExcedidas = filas.some((filaPresupuesto) => filaPresupuesto.excedida);

  const cabecera = grupo('cabecera', fila([
    thColumna('Categoría'),
    thColumna(`Presupuesto (${monedaBase})`, { clase: 'tabla__num' }),
    thColumna('Gastado', { clase: 'tabla__num' }),
    thColumna('Diferencia', { clase: 'tabla__num' }),
  ].join('')));

  const cuerpo = grupo(
    'cuerpo',
    filas.length > 0
      ? filas.map((filaPresupuesto) => filaCategoria(filaPresupuesto, monedaBase)).join('')
      : filaVacia('No hay categorías para mostrar.', { columnas: 4 }),
  );

  const pie = grupo('pie', fila([
    thFila(escaparHtml('Total'), { clase: 'presupuesto-total__etiqueta' }),
    td(`<span class="cifra">${formatearMonto(totales.presupuesto, monedaBase)}</span>`, {
      etiqueta: 'Presupuesto',
      clase: 'tabla__num',
    }),
    td(`<span class="cifra">${formatearMonto(totales.gastado, monedaBase)}</span>`, {
      etiqueta: 'Gastado',
      clase: 'tabla__num',
    }),
    td(
      `<span class="cifra${totales.diferencia < 0 ? ' texto-negativo' : ''}">${montoConSigno(totales.diferencia, monedaBase)}</span>`,
      {
        etiqueta: 'Diferencia',
        clase: 'tabla__num',
      },
    ),
  ].join('')));

  const contenido = tabla({
    clase: 'tabla--presupuesto tabla--responsiva',
    caption: `Presupuesto, gastado y diferencia por categoría en ${monedaBase}`,
    contenido: `${cabecera}${cuerpo}${pie}`,
  });

  return `
    <div class="tabla-envoltura">${contenido}</div>
    ${hayExcedidas
      ? `<p class="nota-alerta">${icono('alerta')}<span>Las filas resaltadas superaron su presupuesto.</span></p>`
      : ''}`;
}

function construirImprimible(estado, nombreMes) {
  const { ajustes } = estado.datos;
  const { indicadores, filas, totales, gastos } = estado.derivado.mes;
  const moneda = ajustes.monedaBase;
  const nombresCategorias = new Map(
    ajustes.categorias.map((categoria) => [categoria.id, categoria.nombre]),
  );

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
      <td class="tabla__num">${montoConSigno(valor, moneda)}</td>
    </tr>`).join('');

  const filasCategorias = filas.map((filaPresupuesto) => `
    <tr class="${filaPresupuesto.excedida ? 'fila--excedida' : ''}">
      <th scope="row">${escaparHtml(filaPresupuesto.nombre)}${filaPresupuesto.excedida ? ' (excedido)' : ''}</th>
      <td class="tabla__num">${formatearMonto(filaPresupuesto.presupuesto, moneda)}</td>
      <td class="tabla__num">${formatearMonto(filaPresupuesto.gastado, moneda)}</td>
      <td class="tabla__num">${montoConSigno(filaPresupuesto.diferencia, moneda)}</td>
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
      <table class="tabla-imprimible tabla-imprimible--resumen">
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
            <td class="tabla__num">${montoConSigno(totales.diferencia, moneda)}</td>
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
      <section class="vista vista--mes vista--pantalla" aria-labelledby="titulo-mes">
        ${cabecera}
        <div class="tarjeta">
          ${estadoVacio({
            icono: 'mes',
            titulo: `Sin datos en ${nombreMes}`,
            detalle: 'Cargá el primer gasto o ingreso del mes para ver los indicadores, el presupuesto y la inversión.',
            acciones: `${botonNuevoGasto()}
              <button type="button" class="boton boton--secundario" data-accion="cambiar-vista" data-vista="ingresos">Cargar ingresos</button>`,
          })}
        </div>
      </section>`;
    restaurarFoco(contenedor, memoriaFoco);
    return;
  }

  const { indicadores, filas, totales } = derivadoMes;
  const filasConDatos = filas.filter((filaPresupuesto) => (
    filaPresupuesto.presupuesto > 0 || filaPresupuesto.gastado > 0
  ));
  const bloqueGrafico = filasConDatos.length > 0
    ? `<div class="grafico-presupuesto">
        <canvas id="grafico-presupuesto" role="img" aria-label="Gráfico de barras: presupuesto versus gastado por categoría en ${escaparHtml(monedaBase)}"></canvas>
      </div>`
    : '<p class="grafico-vacio">Cargá presupuestos o gastos para ver la comparación por categoría.</p>';

  contenedor.innerHTML = `
    <section class="vista vista--mes vista--pantalla" aria-labelledby="titulo-mes">
      ${cabecera}

      ${bloqueHeroe(indicadores, monedaBase, nombreMes)}

      <div class="mes-analisis">
        ${bloqueFlujo(indicadores, monedaBase)}
        ${renderPanelInversion(estado)}
      </div>

      <section class="tarjeta panel-tabla" aria-labelledby="titulo-presupuesto">
        <div class="panel-tabla__cabecera">
          <h2 class="panel__titulo" id="titulo-presupuesto">Presupuesto por categoría</h2>
          <p class="panel-tabla__ayuda">Se guarda al salir del campo</p>
        </div>
        ${bloquePresupuesto(filas, totales, monedaBase)}
      </section>

      <section class="tarjeta panel-grafico" aria-labelledby="titulo-grafico">
        <h2 class="panel__titulo" id="titulo-grafico">Presupuesto vs gastado</h2>
        ${bloqueGrafico}
      </section>

      <footer class="pie-mes">
        <p class="pie-mes__texto">Elimina los datos de ${escaparHtml(nombreMes)}. No se puede deshacer.</p>
        <button
          type="button"
          class="boton boton--peligro-fantasma pie-mes__boton"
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
