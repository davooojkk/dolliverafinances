/**
 * Vista Ingresos: bloques de ingresos recurrentes y extra del mes, con totales
 * por bloque y total general. Alta/edición en modal y borrado con Deshacer.
 */

import { etiquetaMes } from '../../util/fechas.js';
import { estadoVacio } from '../componentes/estado-vacio.js';
import { escaparHtml } from '../escapar.js';
import { capturarFoco, restaurarFoco } from '../foco.js';
import { formatearFecha, formatearMonto } from '../formato.js';
import { icono } from '../iconos.js';

function botonNuevoIngreso(clase, { primario = false, etiqueta } = {}) {
  const texto = etiqueta ?? (clase === 'recurrente' ? 'Nuevo recurrente' : 'Nuevo extra');
  const variante = primario ? 'boton--primario' : 'boton--secundario';
  return `<button type="button" class="boton ${variante}" data-accion="abrir-nuevo-ingreso" data-clase="${clase}">
    ${icono('mas')}<span>${escaparHtml(texto)}</span>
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

function bloqueTotales(derivado, monedaBase) {
  return `
    <div class="indicadores indicadores--ingresos" aria-label="Totales de ingresos">
      ${tarjetaTotal('Ingresos recurrentes', derivado.totalRecurrente, monedaBase, 'Forman la base de inversión')}
      ${tarjetaTotal('Ingresos extra', derivado.totalExtra, monedaBase, 'No computan para invertir')}
      ${tarjetaTotal('Total general', derivado.total, monedaBase, 'Recurrentes + extra')}
    </div>`;
}

function accionesIngreso(item, { clase, campoTexto, enConfirmacion }) {
  const id = escaparHtml(item.id);
  const etiqueta = escaparHtml(item[campoTexto] ?? '');

  if (enConfirmacion) {
    return `
      <div class="confirmar-borrado">
        <span class="confirmar-borrado__texto">¿Eliminar?</span>
        <button
          type="button"
          class="boton boton--peligro boton--sm"
          data-accion="confirmar-eliminar-ingreso"
          data-clase="${clase}"
          data-id="${id}"
        >Confirmar</button>
        <button type="button" class="boton boton--secundario boton--sm" data-accion="cancelar-confirmar-borrado-ingreso">Cancelar</button>
      </div>`;
  }

  return `
    <div class="acciones-fila">
      <button
        type="button"
        class="boton boton--secundario boton--sm"
        data-accion="abrir-editar-ingreso"
        data-clase="${clase}"
        data-id="${id}"
        aria-label="Editar ${etiqueta}"
      >${icono('lapiz')}<span>Editar</span></button>
      <button
        type="button"
        class="boton boton--peligro-fantasma boton--sm"
        data-accion="pedir-confirmar-borrado-ingreso"
        data-clase="${clase}"
        data-id="${id}"
        aria-label="Eliminar ${etiqueta}"
      >${icono('basura')}<span>Eliminar</span></button>
    </div>`;
}

function filaMovimiento(movimiento, {
  clase,
  campoTexto,
  monedaBase,
  confirmacion,
}) {
  const enConfirmacion = Boolean(confirmacion)
    && confirmacion.clase === clase
    && confirmacion.id === movimiento.id;

  return `
    <tr class="${enConfirmacion ? 'fila--confirmando' : ''}">
      <td class="tabla__fecha cifra">${formatearFecha(movimiento.fecha)}</td>
      <td class="tabla__descripcion">${escaparHtml(movimiento[campoTexto] ?? '')}</td>
      <td class="tabla__num cifra">${formatearMonto(movimiento.monto, movimiento.moneda)} <span class="celda-moneda">${escaparHtml(movimiento.moneda)}</span></td>
      <td class="tabla__num cifra">${formatearMonto(movimiento.montoBase, monedaBase)}</td>
      <td class="tabla__acciones">${accionesIngreso(movimiento, { clase, campoTexto, enConfirmacion })}</td>
    </tr>`;
}

function bloqueIngresos({
  id,
  titulo,
  detalle,
  clase,
  campoTexto,
  movimientos,
  total,
  textoVacio,
  boton,
  estado,
  monedaBase,
}) {
  const confirmacion = estado.ui.confirmarBorradoIngreso;
  const cuerpo = movimientos.length > 0
    ? movimientos.map((movimiento) => filaMovimiento(movimiento, {
      clase,
      campoTexto,
      monedaBase,
      confirmacion,
    })).join('')
    : `<tr><td colspan="5" class="tabla__vacia">${escaparHtml(textoVacio)}</td></tr>`;

  return `
    <section class="tarjeta panel-ingresos" aria-labelledby="${id}">
      <div class="panel-ingresos__cabecera">
        <div>
          <h2 class="panel__titulo" id="${id}">${escaparHtml(titulo)}</h2>
          <p class="panel__detalle">${escaparHtml(detalle)}</p>
        </div>
        ${boton}
      </div>

      <div class="tabla-envoltura">
        <table class="tabla tabla--ingresos">
          <caption class="solo-lectores">${escaparHtml(titulo)} en ${escaparHtml(monedaBase)}</caption>
          <thead>
            <tr>
              <th scope="col">Fecha</th>
              <th scope="col">${clase === 'recurrente' ? 'Nombre' : 'Descripción'}</th>
              <th scope="col" class="tabla__num">Monto</th>
              <th scope="col" class="tabla__num">En base (${escaparHtml(monedaBase)})</th>
              <th scope="col" class="tabla__acciones">Acciones</th>
            </tr>
          </thead>
          <tbody>${cuerpo}</tbody>
          <tfoot>
            <tr>
              <th scope="row" colspan="3">Total ${clase === 'recurrente' ? 'recurrente' : 'extra'}</th>
              <td class="tabla__num cifra">${formatearMonto(total, monedaBase)}</td>
              <td></td>
            </tr>
          </tfoot>
        </table>
      </div>
    </section>`;
}

export function renderVistaIngresos(contenedor, estado) {
  const memoriaFoco = capturarFoco(contenedor);
  const { ajustes } = estado.datos;
  const clave = estado.ui.mes;
  const nombreMes = etiquetaMes(clave);
  const monedaBase = ajustes.monedaBase;
  const derivado = estado.derivado.ingresos;

  const cabecera = `
    <header class="vista__cabecera">
      <div>
        <p class="vista__sobretitulo">Entradas</p>
        <h1 class="vista__titulo" id="titulo-ingresos">Ingresos · ${nombreMes}</h1>
        <p class="vista__descripcion">Los importes en otra moneda se convierten a ${escaparHtml(monedaBase)} con las cotizaciones guardadas.</p>
      </div>
      <div class="vista__acciones">
        ${botonNuevoIngreso('extra', { primario: true, etiqueta: 'Nuevo ingreso extra' })}
      </div>
    </header>`;

  if (!derivado.existe) {
    contenedor.innerHTML = `
      <section class="vista" aria-labelledby="titulo-ingresos">
        ${cabecera}
        <div class="tarjeta">
          ${estadoVacio({
            icono: 'ingresos',
            titulo: 'Todavía no hay ingresos en este mes',
            detalle: 'Cargá un ingreso recurrente (por ejemplo el sueldo) o uno extra. El mes se crea automáticamente con el primer movimiento.',
            acciones: `
              ${botonNuevoIngreso('recurrente', { primario: true })}
              ${botonNuevoIngreso('extra', { primario: false, etiqueta: 'Nuevo extra' })}
            `,
          })}
        </div>
      </section>`;
    restaurarFoco(contenedor, memoriaFoco);
    return;
  }

  contenedor.innerHTML = `
    <section class="vista" aria-labelledby="titulo-ingresos">
      ${cabecera}
      ${bloqueTotales(derivado, monedaBase)}

      ${bloqueIngresos({
        id: 'titulo-ingresos-recurrentes',
        titulo: 'Ingresos recurrentes',
        detalle: 'Los del mes (desde la plantilla o cargados acá). Son la base para calcular la inversión.',
        clase: 'recurrente',
        campoTexto: 'nombre',
        movimientos: derivado.recurrentes,
        total: derivado.totalRecurrente,
        textoVacio: 'No hay ingresos recurrentes cargados en este mes.',
        boton: `<button type="button" class="boton boton--secundario boton--sm" data-accion="abrir-nuevo-ingreso" data-clase="recurrente">
          ${icono('mas')}<span>Agregar recurrente</span>
        </button>`,
        estado,
        monedaBase,
      })}

      ${bloqueIngresos({
        id: 'titulo-ingresos-extra',
        titulo: 'Ingresos extra',
        detalle: 'Entradas puntuales del mes. No se usan como base de inversión.',
        clase: 'extra',
        campoTexto: 'descripcion',
        movimientos: derivado.extras,
        total: derivado.totalExtra,
        textoVacio: 'No hay ingresos extra cargados en este mes.',
        boton: `<button type="button" class="boton boton--secundario boton--sm" data-accion="abrir-nuevo-ingreso" data-clase="extra">
          ${icono('mas')}<span>Agregar extra</span>
        </button>`,
        estado,
        monedaBase,
      })}
    </section>`;

  restaurarFoco(contenedor, memoriaFoco);
}
