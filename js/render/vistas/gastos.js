/**
 * Vista Gastos: listado de gastos variables del mes con filtros, orden,
 * edición/borrado (confirmación integrada + Deshacer desde el aviso) y alta en modal.
 */

import { categoriasOrdenadas } from '../../calculos/agregados.js';
import { ORDENES_GASTOS } from '../../calculos/gastos.js';
import { etiquetaMes } from '../../util/fechas.js';
import { cabeceraPagina } from '../componentes/cabecera-pagina.js';
import { estadoVacio } from '../componentes/estado-vacio.js';
import { selectorMes } from '../componentes/selector-mes.js';
import { escaparHtml } from '../escapar.js';
import { capturarFoco, restaurarFoco } from '../foco.js';
import { formatearFecha, formatearMonto } from '../formato.js';
import { icono } from '../iconos.js';

const ETIQUETAS_ORDEN = {
  'fecha-desc': 'Fecha · más recientes primero',
  'fecha-asc': 'Fecha · más antiguas primero',
  'monto-desc': 'Monto · mayor primero',
  'monto-asc': 'Monto · menor primero',
};

function botonNuevoGasto() {
  return `<button type="button" class="boton boton--primario" data-accion="abrir-nuevo-gasto">
    ${icono('mas')}<span>Nuevo gasto</span>
  </button>`;
}

function opcion(valor, etiqueta, seleccionada) {
  return `<option value="${escaparHtml(valor)}"${seleccionada ? ' selected' : ''}>${escaparHtml(etiqueta)}</option>`;
}

function barraFiltros(estado, categorias) {
  const { ajustes } = estado.datos;
  const filtros = estado.ui.filtrosGastos;

  const monedas = ajustes.monedas.filter(
    (moneda) => moneda.activa || moneda.codigo === filtros.moneda,
  );

  const opcionesCategorias = [
    opcion('', 'Todas las categorías', filtros.categoriaId === ''),
    ...categorias.map((categoria) => opcion(
      categoria.id,
      categoria.archivada ? `${categoria.nombre} (archivada)` : categoria.nombre,
      categoria.id === filtros.categoriaId,
    )),
  ].join('');

  const opcionesMonedas = [
    opcion('', 'Todas las monedas', filtros.moneda === ''),
    ...monedas.map((moneda) => opcion(moneda.codigo, moneda.codigo, moneda.codigo === filtros.moneda)),
  ].join('');

  const opcionesOrden = ORDENES_GASTOS.map((orden) => opcion(
    orden,
    ETIQUETAS_ORDEN[orden] ?? orden,
    orden === filtros.orden,
  )).join('');

  return `
    <div class="tarjeta filtros-gastos" role="search" aria-label="Filtros de gastos">
      <div class="filtros-gastos__grid">
        <div class="campo campo--compacto">
          <label class="campo__etiqueta" for="filtro-categoria">Categoría</label>
          <select class="entrada" id="filtro-categoria" data-filtro="categoriaId">${opcionesCategorias}</select>
        </div>

        <div class="campo campo--compacto">
          <label class="campo__etiqueta" for="filtro-moneda">Moneda</label>
          <select class="entrada" id="filtro-moneda" data-filtro="moneda">${opcionesMonedas}</select>
        </div>

        <div class="campo campo--compacto">
          <label class="campo__etiqueta" for="filtro-texto">Buscar</label>
          <input
            class="entrada"
            id="filtro-texto"
            type="search"
            autocomplete="off"
            placeholder="Descripción del gasto"
            data-filtro="texto"
            value="${escaparHtml(filtros.texto)}"
          />
        </div>

        <div class="campo campo--compacto">
          <label class="campo__etiqueta" for="filtro-orden">Orden</label>
          <select class="entrada" id="filtro-orden" data-filtro="orden">${opcionesOrden}</select>
        </div>
      </div>
    </div>`;
}

function accionesGasto(gasto, enConfirmacion) {
  const id = escaparHtml(gasto.id);
  const descripcion = escaparHtml(gasto.descripcion);

  if (enConfirmacion) {
    return `
      <div class="confirmar-borrado">
        <span class="confirmar-borrado__texto">¿Eliminar?</span>
        <button type="button" class="boton boton--peligro boton--sm" data-accion="confirmar-eliminar-gasto" data-id="${id}">Confirmar</button>
        <button type="button" class="boton boton--secundario boton--sm" data-accion="cancelar-confirmar-borrado">Cancelar</button>
      </div>`;
  }

  return `
    <div class="acciones-fila">
      <button
        type="button"
        class="boton boton--secundario boton--sm"
        data-accion="abrir-editar-gasto"
        data-id="${id}"
        aria-label="Editar ${descripcion}"
      >${icono('lapiz')}<span>Editar</span></button>
      <button
        type="button"
        class="boton boton--peligro-fantasma boton--sm"
        data-accion="pedir-confirmar-borrado"
        data-id="${id}"
        aria-label="Eliminar ${descripcion}"
      >${icono('basura')}<span>Eliminar</span></button>
    </div>`;
}

function filaGasto(gasto, { estado, monedaBase, categoriasPorId }) {
  const categoria = categoriasPorId.get(gasto.categoriaId);
  const color = categoria && /^#[0-9a-f]{6}$/i.test(categoria.color) ? categoria.color : '#94a3b8';
  const nombreCategoria = categoria?.nombre ?? 'Sin categoría';
  const enConfirmacion = estado.ui.confirmarBorrado === gasto.id;

  return `
    <tr class="${enConfirmacion ? 'fila--confirmando' : ''}">
      <td class="tabla__fecha cifra">${formatearFecha(gasto.fecha)}</td>
      <td class="tabla__descripcion">${escaparHtml(gasto.descripcion)}</td>
      <td>
        <span class="celda-categoria">
          <span class="punto-color" style="--color-punto: ${color}" aria-hidden="true"></span>
          <span>${escaparHtml(nombreCategoria)}</span>
        </span>
      </td>
      <td class="tabla__num">
        <span class="cifra">${formatearMonto(gasto.monto, gasto.moneda)}</span>
        ${gasto.moneda !== monedaBase
          ? `<span class="celda-monto__base">En base: ${formatearMonto(gasto.montoBase, monedaBase)}</span>`
          : ''}
      </td>
      <td class="tabla__acciones">${accionesGasto(gasto, enConfirmacion)}</td>
    </tr>`;
}

export function renderVistaGastos(contenedor, estado) {
  const memoriaFoco = capturarFoco(contenedor);
  const { ajustes } = estado.datos;
  const clave = estado.ui.mes;
  const nombreMes = etiquetaMes(clave);
  const monedaBase = ajustes.monedaBase;
  const categorias = categoriasOrdenadas(ajustes);
  const categoriasPorId = new Map(categorias.map((categoria) => [categoria.id, categoria]));
  const derivadoGastos = estado.derivado.gastos;

  const cabecera = cabeceraPagina({
    id: 'titulo-gastos',
    titulo: 'Gastos',
    descripcion: `Gastos variables de ${escaparHtml(nombreMes)} en <strong>${escaparHtml(monedaBase)}</strong>.`,
    control: selectorMes(clave),
    acciones: derivadoGastos.cantidadTotal > 0 ? botonNuevoGasto() : '',
  });

  if (derivadoGastos.cantidadTotal === 0) {
    contenedor.innerHTML = `
      <section class="vista" aria-labelledby="titulo-gastos">
        ${cabecera}
        <div class="tarjeta">
          ${estadoVacio({
            icono: 'gastos',
            titulo: 'Todavía no hay gastos en este mes',
            detalle: 'Cargá el primero para ver el listado y los totales del mes. El mes se crea automáticamente con el primer movimiento.',
            acciones: botonNuevoGasto(),
          })}
        </div>
      </section>`;
    restaurarFoco(contenedor, memoriaFoco);
    return;
  }

  const gastos = derivadoGastos.filtrados;
  const filas = gastos.length > 0
    ? gastos.map((gasto) => filaGasto(gasto, { estado, monedaBase, categoriasPorId })).join('')
    : '<tr><td colspan="5" class="tabla__vacia">No hay gastos que coincidan con los filtros.</td></tr>';

  const resumen = `Mostrando <span class="cifra">${gastos.length}</span> de <span class="cifra">${derivadoGastos.cantidadTotal}</span> gastos · Total filtrado: <strong class="cifra">${formatearMonto(derivadoGastos.totalBase, monedaBase)}</strong>`;

  contenedor.innerHTML = `
    <section class="vista" aria-labelledby="titulo-gastos">
      ${cabecera}
      ${barraFiltros(estado, categorias)}
      <div class="tabla-envoltura tarjeta">
        <table class="tabla tabla--gastos">
          <caption class="solo-lectores">Gastos variables de ${escaparHtml(nombreMes)} en ${escaparHtml(monedaBase)}</caption>
          <thead>
            <tr>
              <th scope="col">Fecha</th>
              <th scope="col">Descripción</th>
              <th scope="col">Categoría</th>
              <th scope="col" class="tabla__num">Monto</th>
              <th scope="col" class="tabla__acciones">Acciones</th>
            </tr>
          </thead>
          <tbody>${filas}</tbody>
        </table>
      </div>
      <p class="gastos-resumen" role="status">${resumen}</p>
    </section>`;

  restaurarFoco(contenedor, memoriaFoco);
}
