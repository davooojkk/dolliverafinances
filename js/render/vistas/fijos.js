/**
 * Vista Fijos: gastos fijos del mes con estado pagado/impago y fecha de pago,
 * más sección aparte de pendientes arrastrados de meses anteriores.
 * Los pendientes no afectan los indicadores del mes.
 */

import { etiquetaMes } from '../../util/fechas.js';
import { estadoVacio } from '../componentes/estado-vacio.js';
import { escaparHtml } from '../escapar.js';
import { capturarFoco, restaurarFoco } from '../foco.js';
import { formatearFecha, formatearMonto } from '../formato.js';
import { icono } from '../iconos.js';

function botonNuevoFijo(primario = false) {
  const variante = primario ? 'boton--primario' : 'boton--secundario';
  return `<button type="button" class="boton ${variante}" data-accion="abrir-nuevo-fijo">
    ${icono('mas')}<span>Nuevo gasto fijo</span>
  </button>`;
}

function tarjetaTotal(etiqueta, valor, moneda, detalle) {
  return `
    <article class="indicador">
      <h3 class="indicador__etiqueta">${escaparHtml(etiqueta)}</h3>
      <p class="indicador__valor cifra">${formatearMonto(valor, moneda)}</p>
      <p class="indicador__detalle">${escaparHtml(detalle)}</p>
    </article>`;
}

function accionesFijo(fijo, enConfirmacion) {
  const id = escaparHtml(fijo.id);
  const nombre = escaparHtml(fijo.nombre);

  if (enConfirmacion) {
    return `
      <div class="confirmar-borrado">
        <span class="confirmar-borrado__texto">¿Eliminar?</span>
        <button type="button" class="boton boton--peligro boton--sm" data-accion="confirmar-eliminar-fijo" data-id="${id}">Confirmar</button>
        <button type="button" class="boton boton--secundario boton--sm" data-accion="cancelar-confirmar-borrado-fijo">Cancelar</button>
      </div>`;
  }

  return `
    <div class="acciones-fila">
      <button
        type="button"
        class="boton boton--secundario boton--sm"
        data-accion="abrir-editar-fijo"
        data-id="${id}"
        aria-label="Editar ${nombre}"
      >${icono('lapiz')}<span>Editar</span></button>
      <button
        type="button"
        class="boton boton--peligro-fantasma boton--sm"
        data-accion="pedir-confirmar-borrado-fijo"
        data-id="${id}"
        aria-label="Eliminar ${nombre}"
      >${icono('basura')}<span>Eliminar</span></button>
    </div>`;
}

function filaFijo(fijo, { monedaBase, enConfirmacion }) {
  const id = escaparHtml(fijo.id);
  const pagado = fijo.pagado === true;
  const fechaPago = fijo.fechaPago ?? '';

  return `
    <tr class="${enConfirmacion ? 'fila--confirmando' : ''}">
      <td class="tabla__descripcion">${escaparHtml(fijo.nombre)}</td>
      <td class="tabla__num cifra">${formatearMonto(fijo.monto, monedaBase)}</td>
      <td>
        <label class="interruptor">
          <input
            type="checkbox"
            id="fijo-pagado-${id}"
            data-fijo-pagado="${id}"
            ${pagado ? 'checked' : ''}
          />
          <span>${pagado ? 'Pagado' : 'Impago'}</span>
        </label>
      </td>
      <td>
        ${pagado
          ? `<input
              class="entrada entrada--fecha"
              type="date"
              id="fijo-fecha-${id}"
              data-fecha-pago-fijo="${id}"
              value="${escaparHtml(fechaPago)}"
              aria-label="Fecha de pago de ${escaparHtml(fijo.nombre)}"
            />`
          : '<span class="celda-tenue">Sin fecha de pago</span>'}
      </td>
      <td class="tabla__acciones">${accionesFijo(fijo, enConfirmacion)}</td>
    </tr>`;
}

function bloqueFijos(estado, monedaBase) {
  const { gastos, resumen } = estado.derivado.fijos;
  const cuerpo = gastos.length > 0
    ? gastos.map((fijo) => filaFijo(fijo, {
      monedaBase,
      enConfirmacion: estado.ui.confirmarBorradoFijo === fijo.id,
    })).join('')
    : '<tr><td colspan="5" class="tabla__vacia">No hay gastos fijos cargados en este mes. Usá «Nuevo gasto fijo» para agregar el primero.</td></tr>';

  return `
    <div class="indicadores indicadores--fijos" aria-label="Resumen de gastos fijos">
      ${tarjetaTotal('Total fijos del mes', resumen.total, monedaBase, `${resumen.cantidad} ${resumen.cantidad === 1 ? 'gasto fijo' : 'gastos fijos'} en total`)}
      ${tarjetaTotal('Pagado', resumen.pagado, monedaBase, `${resumen.cantidadPagados} ${resumen.cantidadPagados === 1 ? 'pagado' : 'pagados'}`)}
      ${tarjetaTotal('Impago', resumen.impago, monedaBase, `${resumen.cantidadImpagos} ${resumen.cantidadImpagos === 1 ? 'impago' : 'impagos'}`)}
    </div>

    <section class="tarjeta panel-ingresos" aria-labelledby="titulo-fijos-mes">
      <div class="panel-ingresos__cabecera">
        <div>
          <h2 class="panel__titulo" id="titulo-fijos-mes">Gastos fijos del mes</h2>
          <p class="panel__detalle">Se cuentan siempre en los indicadores del mes, estén pagados o impagos. Los impagos pasan a pendientes del siguiente mes con datos.</p>
        </div>
        <button type="button" class="boton boton--secundario boton--sm" data-accion="abrir-nuevo-fijo">
          ${icono('mas')}<span>Agregar fijo</span>
        </button>
      </div>
      <div class="tabla-envoltura">
        <table class="tabla tabla--fijos">
          <caption class="solo-lectores">Gastos fijos en ${escaparHtml(monedaBase)}</caption>
          <thead>
            <tr>
              <th scope="col">Nombre</th>
              <th scope="col" class="tabla__num">Monto</th>
              <th scope="col">Estado</th>
              <th scope="col">Fecha de pago</th>
              <th scope="col" class="tabla__acciones">Acciones</th>
            </tr>
          </thead>
          <tbody>${cuerpo}</tbody>
          <tfoot>
            <tr>
              <th scope="row" colspan="1">Total fijos</th>
              <td class="tabla__num cifra">${formatearMonto(resumen.total, monedaBase)}</td>
              <td colspan="3"></td>
            </tr>
          </tfoot>
        </table>
      </div>
    </section>`;
}

function bloquePendientes(estado, monedaBase) {
  const { pendientes, resumenPendientes } = estado.derivado.fijos;

  if (pendientes.length === 0) {
    return `
      <section class="tarjeta panel-ingresos" aria-labelledby="titulo-pendientes">
        <h2 class="panel__titulo" id="titulo-pendientes">Pendientes de meses anteriores</h2>
        <p class="panel__detalle">No hay pendientes arrastrados. Los gastos fijos impagos de un mes aparecen acá en el siguiente mes con datos.</p>
      </section>`;
  }

  const filas = pendientes.map((pendiente) => {
    const id = escaparHtml(pendiente.id);
    const pagado = Boolean(pendiente.fechaPago);
    const origen = pendiente.mesOrigen ? etiquetaMes(pendiente.mesOrigen) : 'Mes anterior';

    return `
      <tr>
        <td class="tabla__fecha">${escaparHtml(origen)}</td>
        <td class="tabla__descripcion">${escaparHtml(pendiente.nombre)}</td>
        <td class="tabla__num cifra">${formatearMonto(pendiente.monto, monedaBase)}</td>
        <td>
          <label class="interruptor">
            <input
              type="checkbox"
              id="pendiente-pagado-${id}"
              data-pendiente-pagado="${id}"
              ${pagado ? 'checked' : ''}
            />
            <span>${pagado ? 'Pagado' : 'Impago'}</span>
          </label>
        </td>
        <td>
          ${pagado
            ? `<input
                class="entrada entrada--fecha"
                type="date"
                id="pendiente-fecha-${id}"
                data-fecha-pago-pendiente="${id}"
                value="${escaparHtml(pendiente.fechaPago)}"
                aria-label="Fecha de pago de ${escaparHtml(pendiente.nombre)}"
              />`
            : '<span class="celda-tenue">Sin fecha de pago</span>'}
        </td>
      </tr>`;
  }).join('');

  return `
    <section class="tarjeta panel-ingresos" aria-labelledby="titulo-pendientes">
      <div class="panel-ingresos__cabecera">
        <div>
          <h2 class="panel__titulo" id="titulo-pendientes">Pendientes de meses anteriores</h2>
          <p class="panel__detalle">Arrastrados desde meses anteriores. Se pueden marcar pagados con su fecha, pero no afectan los indicadores de este mes ni se vuelven a sumar. Se recalculan si editás meses anteriores.</p>
        </div>
        <p class="pendientes-resumen">Impagos: <strong class="cifra">${formatearMonto(resumenPendientes.impago, monedaBase)}</strong> · Total: <strong class="cifra">${formatearMonto(resumenPendientes.total, monedaBase)}</strong></p>
      </div>
      <div class="tabla-envoltura">
        <table class="tabla tabla--pendientes">
          <caption class="solo-lectores">Pendientes de meses anteriores en ${escaparHtml(monedaBase)}</caption>
          <thead>
            <tr>
              <th scope="col">Mes de origen</th>
              <th scope="col">Nombre</th>
              <th scope="col" class="tabla__num">Monto</th>
              <th scope="col">Estado</th>
              <th scope="col">Fecha de pago</th>
            </tr>
          </thead>
          <tbody>${filas}</tbody>
        </table>
      </div>
    </section>`;
}

export function renderVistaFijos(contenedor, estado) {
  const memoriaFoco = capturarFoco(contenedor);
  const { ajustes } = estado.datos;
  const clave = estado.ui.mes;
  const nombreMes = etiquetaMes(clave);
  const monedaBase = ajustes.monedaBase;
  const derivado = estado.derivado.fijos;

  const cabecera = `
    <header class="vista__cabecera">
      <div>
        <p class="vista__sobretitulo">Gastos recurrentes</p>
        <h1 class="vista__titulo" id="titulo-fijos">Fijos · ${escaparHtml(nombreMes)}</h1>
        <p class="vista__descripcion">Gastos fijos del mes en ${escaparHtml(monedaBase)} y pendientes arrastrados de meses anteriores.</p>
      </div>
      <div class="vista__acciones">${botonNuevoFijo(true)}</div>
    </header>`;

  if (!derivado.existe) {
    contenedor.innerHTML = `
      <section class="vista" aria-labelledby="titulo-fijos">
        ${cabecera}
        <div class="tarjeta">
          ${estadoVacio({
            icono: 'fijos',
            titulo: 'Todavía no hay gastos fijos en este mes',
            detalle: 'Cargá el primer gasto fijo. Al crear el mes se precargan los fijos de la plantilla y los pendientes impagos del mes anterior.',
            acciones: botonNuevoFijo(true),
          })}
        </div>
      </section>`;
    restaurarFoco(contenedor, memoriaFoco);
    return;
  }

  contenedor.innerHTML = `
    <section class="vista" aria-labelledby="titulo-fijos">
      ${cabecera}
      ${bloqueFijos(estado, monedaBase)}
      ${bloquePendientes(estado, monedaBase)}
    </section>`;

  restaurarFoco(contenedor, memoriaFoco);
}
