/**
 * Vista Ajustes: resumen de solo lectura del estado guardado.
 * Hito 1: verificación de persistencia. La edición se habilita en el Hito 4.
 */

import { montoParaInput } from '../../util/montos.js';
import { etiquetaMes, partesMes } from '../../util/fechas.js';
import { escaparHtml } from '../escapar.js';
import { formatearFechaHora, formatearMonto, formatearTasa } from '../formato.js';
import { icono } from '../iconos.js';

function tarjeta(titulo, cuerpo) {
  return `
    <article class="tarjeta panel">
      <h2 class="panel__titulo">${escaparHtml(titulo)}</h2>
      ${cuerpo}
    </article>`;
}

function textoRegla(regla, monedaBase) {
  if (regla.tipo === 'porcentaje') {
    return `${formatearTasa(regla.valor)} % de los ingresos recurrentes`;
  }
  return `${formatearMonto(regla.valor, monedaBase)} por mes`;
}

function formularioReglaGlobal(ajustes) {
  const regla = ajustes.reglaInversion;
  const esFijo = regla.tipo === 'fijo';
  const valor = esFijo ? montoParaInput(regla.valor) : formatearTasa(regla.valor);
  const monedaBase = escaparHtml(ajustes.monedaBase);

  return `
    <form class="form-regla" id="form-regla-global" novalidate>
      <div class="campo campo--compacto">
        <label class="campo__etiqueta" for="regla-global-tipo">Tipo de regla</label>
        <select class="entrada" id="regla-global-tipo">
          <option value="porcentaje"${esFijo ? '' : ' selected'}>Porcentaje de ingresos recurrentes</option>
          <option value="fijo"${esFijo ? ' selected' : ''}>Monto fijo mensual</option>
        </select>
      </div>
      <div class="campo campo--compacto">
        <label class="campo__etiqueta" for="regla-global-valor">Valor <span id="regla-global-unidad">(${esFijo ? monedaBase : '%'})</span></label>
        <input
          class="entrada entrada--monto"
          id="regla-global-valor"
          type="text"
          inputmode="decimal"
          autocomplete="off"
          placeholder="${esFijo ? '0,00' : '0'}"
          value="${escaparHtml(valor)}"
        />
      </div>
      <button type="submit" class="boton boton--secundario boton--sm">Guardar regla</button>
    </form>
    <p class="panel__detalle">Regla global vigente: ${escaparHtml(textoRegla(regla, ajustes.monedaBase))}. Cada mes puede pisarla con su propia regla.</p>`;
}

export function renderVistaAjustes(contenedor, estado) {
  const { ajustes, meses, version } = estado.datos;

  const monedasActivas = ajustes.monedas.filter((moneda) => moneda.activa);
  const monedasInactivas = ajustes.monedas.filter((moneda) => !moneda.activa);
  const categoriasActivas = ajustes.categorias.filter((categoria) => !categoria.archivada);
  const categoriasArchivadas = ajustes.categorias.filter((categoria) => categoria.archivada);

  const tasas = Object.entries(ajustes.tasas.rates)
    .filter(([codigo]) => codigo !== ajustes.tasas.base)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([codigo, valor]) => `
      <li class="cifra-fila">
        <span>1 ${escaparHtml(ajustes.tasas.base)}</span>
        <span class="cifra">${formatearTasa(valor)} ${escaparHtml(codigo)}</span>
      </li>`)
    .join('');

  const actualizado = ajustes.tasas.actualizado
    ? formatearFechaHora(ajustes.tasas.actualizado)
    : 'Sin consultar a la API todavía';

  const clavesMeses = Object.keys(meses).sort();
  const mesesTexto = clavesMeses.length === 0
    ? 'Ningún mes registrado'
    : `${clavesMeses.length} ${clavesMeses.length === 1 ? 'mes registrado' : 'meses registrados'} · último: ${etiquetaMes(clavesMeses[clavesMeses.length - 1])}`;

  const anios = [...new Set(clavesMeses.map((clave) => partesMes(clave)?.anio).filter(Boolean))];

  const monedasTexto = [
    `Base: ${escaparHtml(ajustes.monedaBase)}`,
    `Activas: ${monedasActivas.map((moneda) => escaparHtml(moneda.codigo)).join(' · ')}`,
    monedasInactivas.length > 0
      ? `Inactivas: ${monedasInactivas.map((moneda) => escaparHtml(moneda.codigo)).join(' · ')}`
      : '',
  ].filter(Boolean).map((linea) => `<p class="panel__detalle">${linea}</p>`).join('');

  const categoriasTexto = `
    <p class="panel__dato"><strong class="cifra">${categoriasActivas.length}</strong> activas</p>
    <p class="panel__detalle">Archivadas: <span class="cifra">${categoriasArchivadas.length}</span></p>
    <p class="panel__detalle">${categoriasActivas.map((categoria) => escaparHtml(categoria.nombre)).join(' · ')}</p>`;

  contenedor.innerHTML = `
    <section class="vista" aria-labelledby="titulo-ajustes">
      <header class="vista__cabecera">
        <div>
          <p class="vista__sobretitulo">Configuración</p>
          <h1 class="vista__titulo" id="titulo-ajustes">Ajustes</h1>
          <p class="vista__descripcion">Resumen del estado guardado en este navegador.</p>
        </div>
      </header>

      <div class="paneles">
        ${tarjeta('Moneda base y monedas', monedasTexto)}
        ${tarjeta('Categorías', categoriasTexto)}
        ${tarjeta('Regla de inversión', formularioReglaGlobal(ajustes))}
        ${tarjeta('Cotizaciones guardadas', `
          <ul class="cifra-lista">${tasas}</ul>
          <p class="panel__detalle">${escaparHtml(actualizado)}</p>`)}
        ${tarjeta('Apariencia', `
          <p class="panel__dato">Tema <strong>${escaparHtml(ajustes.tema)}</strong></p>
          <p class="panel__detalle">Oscuro por defecto; el tema claro se elige en esta vista.</p>`)}
        ${tarjeta('Datos', `
          <p class="panel__dato">${escaparHtml(mesesTexto)}</p>
          <p class="panel__detalle">${anios.length ? `Años con datos: ${anios.map((anio) => `<span class="cifra">${anio}</span>`).join(' · ')}` : 'Sin años con datos'}</p>
          <p class="panel__detalle">Versión del esquema: <span class="cifra">${version}</span></p>`)}
      </div>

      <p class="nota-vista">
        ${icono('ajustes')}
        <span>La edición de ajustes, backup y exportación se habilitan en las próximas etapas.</span>
      </p>
    </section>`;
}
