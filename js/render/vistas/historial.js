/**
 * Vista Historial: tabla mensual del año con totales acumulados.
 * Clic o teclado en un mes abre esa vista Mes.
 */

import { aniosConDatos, resumenAnual } from '../../calculos/historial.js';
import { etiquetaMes } from '../../util/fechas.js';
import { estadoVacio } from '../componentes/estado-vacio.js';
import { escaparHtml } from '../escapar.js';
import { capturarFoco, restaurarFoco } from '../foco.js';
import { formatearMonto } from '../formato.js';
import { icono } from '../iconos.js';

function celdaMonto(valor, moneda) {
  const claseNegativa = valor < 0 ? ' texto-negativo' : '';
  return `<td class="tabla__num cifra${claseNegativa}">${formatearMonto(valor, moneda)}</td>`;
}

function filaHistorial(fila, moneda) {
  const clave = escaparHtml(fila.clave);
  const etiqueta = escaparHtml(etiquetaMes(fila.clave));

  return `
    <tr class="historial__fila" data-fila-historial data-clave="${clave}">
      <th scope="row" class="historial__mes">
        <button
          type="button"
          class="historial__enlace"
          data-accion="abrir-mes-historial"
          data-clave="${clave}"
          aria-label="Abrir ${etiqueta}"
        >${etiqueta}</button>
      </th>
      ${celdaMonto(fila.ingresos, moneda)}
      ${celdaMonto(fila.gastosFijos, moneda)}
      ${celdaMonto(fila.gastosVariables, moneda)}
      ${celdaMonto(fila.gastoTotal, moneda)}
      ${celdaMonto(fila.sobrante, moneda)}
      ${celdaMonto(fila.invertido, moneda)}
      ${celdaMonto(fila.paraGastar, moneda)}
    </tr>`;
}

export function renderVistaHistorial(contenedor, estado) {
  const memoriaFoco = capturarFoco(contenedor);
  const { ajustes, meses } = estado.datos;
  const monedaBase = ajustes.monedaBase;
  const anios = aniosConDatos(meses);

  if (anios.length === 0) {
    contenedor.innerHTML = `
      <section class="vista" aria-labelledby="titulo-historial">
        <header class="vista__cabecera">
          <div>
            <p class="vista__sobretitulo">Evolución</p>
            <h1 class="vista__titulo" id="titulo-historial">Historial</h1>
          </div>
        </header>
        <div class="tarjeta">
          ${estadoVacio({
            icono: 'historial',
            titulo: 'Todavía no hay meses registrados',
            detalle: 'Cuando empieces a cargar movimientos, acá vas a ver la tabla mensual y los totales acumulados del año.',
            acciones: `<button type="button" class="boton boton--primario" data-accion="cambiar-vista" data-vista="mes">Ir a Mes</button>`,
          })}
        </div>
      </section>`;
    restaurarFoco(contenedor, memoriaFoco);
    return;
  }

  const anioSolicitado = estado.ui.anioHistorial;
  const anio = anios.includes(anioSolicitado) ? anioSolicitado : anios[0];
  const { filas, totales } = resumenAnual(meses, ajustes, anio);

  const opcionesAnio = anios.map((valor) => `
    <option value="${valor}"${valor === anio ? ' selected' : ''}>${valor}</option>`).join('');

  const cuerpo = filas.map((fila) => filaHistorial(fila, monedaBase)).join('');

  const totalesHtml = [
    totales.ingresos,
    totales.gastosFijos,
    totales.gastosVariables,
    totales.gastoTotal,
    totales.sobrante,
    totales.invertido,
    totales.paraGastar,
  ].map((valor) => celdaMonto(valor, monedaBase)).join('');

  contenedor.innerHTML = `
    <section class="vista" aria-labelledby="titulo-historial">
      <header class="vista__cabecera">
        <div>
          <p class="vista__sobretitulo">Evolución</p>
          <h1 class="vista__titulo" id="titulo-historial">Historial</h1>
          <p class="vista__descripcion">Totales mensuales en <strong>${escaparHtml(monedaBase)}</strong>. Hacé clic en un mes para abrirlo.</p>
        </div>
        <div class="vista__acciones">
          <div class="campo campo--compacto historial__selector">
            <label class="campo__etiqueta" for="historial-anio">Año</label>
            <select class="entrada" id="historial-anio" data-campo="anio-historial">${opcionesAnio}</select>
          </div>
        </div>
      </header>

      <div class="tarjeta historial">
        <div
          class="tabla-envoltura"
          role="region"
          aria-label="Tabla del historial de ${anio} en ${escaparHtml(monedaBase)}"
          tabindex="0"
        >
          <table class="tabla tabla--historial">
            <caption class="solo-lectores">Historial mensual de ${anio} en ${escaparHtml(monedaBase)}</caption>
            <thead>
              <tr>
                <th scope="col">Mes</th>
                <th scope="col" class="tabla__num">Ingresos</th>
                <th scope="col" class="tabla__num">Gastos fijos</th>
                <th scope="col" class="tabla__num">Gastos variables</th>
                <th scope="col" class="tabla__num">Gasto total</th>
                <th scope="col" class="tabla__num">Sobrante</th>
                <th scope="col" class="tabla__num">Invertido</th>
                <th scope="col" class="tabla__num">Para gastar</th>
              </tr>
            </thead>
            <tbody>${cuerpo}</tbody>
            <tfoot>
              <tr>
                <th scope="row">Total ${anio}</th>
                ${totalesHtml}
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      <p class="nota-vista">
        ${icono('historial')}
        <span>Los pendientes de meses anteriores no se vuelven a sumar: cada gasto fijo cuenta en su mes de origen.</span>
      </p>
    </section>`;

  restaurarFoco(contenedor, memoriaFoco);
}
