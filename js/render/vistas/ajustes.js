/**
 * Vista Ajustes: las 9 secciones editables de configuración.
 * 1) Moneda base y monedas · 2) Categorías · 3) Tema · 4) Plantilla de ingresos
 * 5) Plantilla de fijos · 6) Presupuestos base · 7) Regla de inversión
 * 8) Estado API de cotizaciones · 9) Datos (backup, CSV, borrar todo).
 */

import {
  COLOR_CATEGORIA_DEFAULT,
  INTERVALO_COTIZACIONES_MS,
  MONEDAS_CURADAS,
} from '../../config.js';
import { categoriasOrdenadas } from '../../calculos/agregados.js';
import { etiquetaMes, partesMes } from '../../util/fechas.js';
import { montoParaInput } from '../../util/montos.js';
import { escaparHtml } from '../escapar.js';
import { capturarFoco, restaurarFoco } from '../foco.js';
import { formatearFechaHora, formatearMonto, formatearTasa } from '../formato.js';
import { icono } from '../iconos.js';

function tarjeta(id, titulo, cuerpo, { ancha = false } = {}) {
  const clase = ancha ? 'tarjeta panel panel--ancha' : 'tarjeta panel';
  return `
    <section class="${clase}" aria-labelledby="${id}">
      <h2 class="panel__titulo" id="${id}">${escaparHtml(titulo)}</h2>
      ${cuerpo}
    </section>`;
}

function nombreMoneda(codigo) {
  const moneda = MONEDAS_CURADAS.find((item) => item.codigo === codigo);
  return moneda ? moneda.nombre : codigo;
}

function textoRegla(regla, monedaBase) {
  if (regla.tipo === 'porcentaje') {
    return `${formatearTasa(regla.valor)} % de los ingresos recurrentes`;
  }
  return `${formatearMonto(regla.valor, monedaBase)} por mes`;
}

/* 1. Moneda base y monedas */
function seccionMonedas(ajustes) {
  const monedasBase = [...ajustes.monedas].sort((a, b) => {
    if (a.codigo === ajustes.monedaBase) return -1;
    if (b.codigo === ajustes.monedaBase) return 1;
    return a.codigo.localeCompare(b.codigo);
  });

  const opcionesBase = monedasBase.map((moneda) => `
    <option value="${escaparHtml(moneda.codigo)}"${moneda.codigo === ajustes.monedaBase ? ' selected' : ''}>${escaparHtml(moneda.codigo)} · ${escaparHtml(nombreMoneda(moneda.codigo))}</option>`).join('');

  const filas = ajustes.monedas.map((moneda) => {
    const esBase = moneda.codigo === ajustes.monedaBase;
    const estado = esBase
      ? '<span class="etiqueta etiqueta--info">Base</span>'
      : `<span class="etiqueta ${moneda.activa ? 'etiqueta--ok' : 'etiqueta--neutra'}">${moneda.activa ? 'Activa' : 'Inactiva'}</span>`;

    const boton = esBase
      ? '<span class="celda-tenue">No se desactiva</span>'
      : `<button
          type="button"
          class="boton boton--secundario boton--sm"
          data-accion="alternar-moneda"
          data-codigo="${escaparHtml(moneda.codigo)}"
        >${moneda.activa ? 'Desactivar' : 'Activar'}</button>`;

    return `
      <li class="fila-ajuste">
        <span class="fila-ajuste__principal">
          <strong class="cifra">${escaparHtml(moneda.codigo)}</strong>
          <span class="fila-ajuste__nombre">${escaparHtml(nombreMoneda(moneda.codigo))}</span>
        </span>
        <span class="fila-ajuste__acciones">
          ${estado}
          ${boton}
        </span>
      </li>`;
  }).join('');

  const disponibles = MONEDAS_CURADAS.filter(
    (moneda) => !ajustes.monedas.some((guardada) => guardada.codigo === moneda.codigo),
  );
  const formularioAgregar = disponibles.length > 0
    ? `
      <form class="form-regla" id="form-agregar-moneda" novalidate>
        <div class="campo campo--compacto">
          <label class="campo__etiqueta" for="moneda-agregar">Agregar moneda de la lista ISO</label>
          <select class="entrada" id="moneda-agregar">
            <option value="" selected>Elegí una moneda</option>
            ${disponibles.map((moneda) => `<option value="${escaparHtml(moneda.codigo)}">${escaparHtml(moneda.codigo)} · ${escaparHtml(moneda.nombre)}</option>`).join('')}
          </select>
        </div>
        <button type="submit" class="boton boton--secundario boton--sm">${icono('mas')}<span>Agregar</span></button>
      </form>`
    : '<p class="panel__detalle">Ya agregaste todas las monedas de la lista curada.</p>';

  return `
    <div class="campo campo--compacto">
      <label class="campo__etiqueta" for="ajuste-moneda-base">Moneda base</label>
      <select class="entrada" id="ajuste-moneda-base">${opcionesBase}</select>
      <p class="panel__detalle">Al cambiarla se recalcula todo el histórico con las cotizaciones guardadas en cada movimiento; los importes cargados en la moneda base se convierten con las tasas vigentes.</p>
    </div>
    <ul class="lista-ajustes lista-ajustes--separada">${filas}</ul>
    ${formularioAgregar}`;
}

/* 2. Categorías */
function filaCategoria(categoria, indice, total, estado, monedaBase) {
  const id = escaparHtml(categoria.id);
  const nombre = escaparHtml(categoria.nombre);
  const color = /^#[0-9a-f]{6}$/i.test(categoria.color ?? '') ? categoria.color : COLOR_CATEGORIA_DEFAULT;
  const conMovimientos = estado.derivado.ajustes.categoriasConMovimientos.includes(categoria.id);
  const confirmando = estado.ui.confirmarBorradoCategoria === categoria.id;

  const accionesFinales = confirmando
    ? `
      <span class="confirmar-borrado">
        <span class="confirmar-borrado__texto">¿Eliminar?</span>
        <button type="button" class="boton boton--peligro boton--sm" data-accion="confirmar-eliminar-categoria" data-id="${id}">Confirmar</button>
        <button type="button" class="boton boton--secundario boton--sm" data-accion="cancelar-confirmar-borrado-categoria">Cancelar</button>
      </span>`
    : conMovimientos
      ? '<span class="celda-tenue" title="Nunca se borra una categoría con movimientos">Con movimientos</span>'
      : `<button
          type="button"
          class="boton boton--peligro-fantasma boton--sm"
          data-accion="pedir-confirmar-borrado-categoria"
          data-id="${id}"
          aria-label="Eliminar ${nombre}"
        >${icono('basura')}<span>Eliminar</span></button>`;

  return `
    <li class="fila-ajuste fila-ajuste--categoria${confirmando ? ' fila-ajuste--confirmando' : ''}">
      <span class="reordenar">
        <button
          type="button"
          class="boton boton--secundario boton--icono boton--sm"
          data-accion="mover-categoria"
          data-id="${id}"
          data-direccion="subir"
          aria-label="Subir ${nombre}"
          ${indice === 0 ? 'disabled' : ''}
        >↑</button>
        <button
          type="button"
          class="boton boton--secundario boton--icono boton--sm"
          data-accion="mover-categoria"
          data-id="${id}"
          data-direccion="bajar"
          aria-label="Bajar ${nombre}"
          ${indice === total - 1 ? 'disabled' : ''}
        >↓</button>
      </span>
      <input
        class="entrada entrada--color"
        type="color"
        id="categoria-color-${id}"
        data-categoria-color="${id}"
        value="${color}"
        aria-label="Color de ${nombre}"
        title="Color de ${nombre}"
      />
      <input
        class="entrada fila-ajuste__campo-nombre"
        type="text"
        id="categoria-nombre-${id}"
        data-categoria-nombre="${id}"
        value="${nombre}"
        maxlength="60"
        autocomplete="off"
        aria-label="Nombre de la categoría ${nombre}"
      />
      ${categoria.archivada ? '<span class="etiqueta etiqueta--neutra">Archivada</span>' : ''}
      <span class="fila-ajuste__acciones">
        <button
          type="button"
          class="boton boton--secundario boton--sm"
          data-accion="alternar-categoria-archivada"
          data-id="${id}"
        >${categoria.archivada ? 'Reactivar' : 'Archivar'}</button>
        ${accionesFinales}
      </span>
    </li>`;
}

function seccionCategorias(estado) {
  const { ajustes } = estado.datos;
  const monedaBase = ajustes.monedaBase;
  const categorias = categoriasOrdenadas(ajustes);

  const filas = categorias.map((categoria, indice) => (
    filaCategoria(categoria, indice, categorias.length, estado, monedaBase)
  )).join('');

  return `
    <form class="form-regla" id="form-nueva-categoria" novalidate>
      <div class="campo campo--compacto">
        <label class="campo__etiqueta" for="categoria-nueva-nombre">Nueva categoría</label>
        <input
          class="entrada"
          id="categoria-nueva-nombre"
          type="text"
          maxlength="60"
          autocomplete="off"
          placeholder="Ej: Educación"
        />
      </div>
      <div class="campo campo--compacto">
        <label class="campo__etiqueta" for="categoria-nueva-color">Color</label>
        <input
          class="entrada entrada--color"
          id="categoria-nueva-color"
          type="color"
          value="${COLOR_CATEGORIA_DEFAULT}"
        />
      </div>
      <button type="submit" class="boton boton--secundario boton--sm">${icono('mas')}<span>Crear categoría</span></button>
    </form>
    <p class="panel__detalle">Una categoría nueva aparece en todos los meses con presupuesto 0. Una archivada se ve solo en los meses donde tiene datos y nunca se elimina si tiene movimientos.</p>
    <ul class="lista-ajustes lista-ajustes--separada">${filas}</ul>`;
}

/* 3. Tema */
function seccionTema(ajustes) {
  const botonTema = (tema, etiqueta) => {
    const activo = ajustes.tema === tema;
    return `<button
      type="button"
      class="boton ${activo ? 'boton--primario' : 'boton--secundario'}"
      data-accion="cambiar-tema"
      data-tema="${tema}"
      aria-pressed="${activo ? 'true' : 'false'}"
    >${etiqueta}</button>`;
  };

  return `
    <div class="selector-tema" role="group" aria-label="Tema de la interfaz">
      ${botonTema('oscuro', 'Oscuro')}
      ${botonTema('claro', 'Claro')}
    </div>
    <p class="panel__detalle">Tema actual: <strong>${escaparHtml(ajustes.tema)}</strong>. La elección se guarda en este navegador.</p>`;
}

/* 4 y 5. Plantillas */
function panelPlantilla(estado, { tipo, id, titulo, detalle, lista, monedaBase }) {
  const confirmacion = estado.ui.confirmarBorradoPlantilla;
  const esIngreso = tipo === 'ingreso';

  const filas = lista.length > 0
    ? lista.map((item) => {
      const itemId = escaparHtml(item.id);
      const nombre = escaparHtml(item.nombre);
      const confirmando = confirmacion?.tipo === tipo && confirmacion?.id === item.id;
      const montoTexto = esIngreso
        ? `${formatearMonto(item.monto, item.moneda ?? monedaBase)} <span class="celda-moneda">${escaparHtml(item.moneda ?? monedaBase)}</span>`
        : formatearMonto(item.monto, monedaBase);

      const acciones = confirmando
        ? `
          <span class="confirmar-borrado">
            <span class="confirmar-borrado__texto">¿Eliminar?</span>
            <button type="button" class="boton boton--peligro boton--sm" data-accion="confirmar-eliminar-plantilla" data-tipo="${tipo}" data-id="${itemId}">Confirmar</button>
            <button type="button" class="boton boton--secundario boton--sm" data-accion="cancelar-confirmar-borrado-plantilla">Cancelar</button>
          </span>`
        : `
          <span class="acciones-fila">
            <button
              type="button"
              class="boton boton--secundario boton--sm"
              data-accion="abrir-editar-plantilla"
              data-tipo="${tipo}"
              data-id="${itemId}"
              aria-label="Editar ${nombre}"
            >${icono('lapiz')}<span>Editar</span></button>
            <button
              type="button"
              class="boton boton--peligro-fantasma boton--sm"
              data-accion="pedir-confirmar-borrado-plantilla"
              data-tipo="${tipo}"
              data-id="${itemId}"
              aria-label="Eliminar ${nombre}"
            >${icono('basura')}<span>Eliminar</span></button>
          </span>`;

      return `
        <li class="fila-ajuste${confirmando ? ' fila-ajuste--confirmando' : ''}">
          <span class="fila-ajuste__principal">
            <span class="fila-ajuste__nombre">${nombre}</span>
            <strong class="cifra">${montoTexto}</strong>
          </span>
          ${acciones}
        </li>`;
    }).join('')
    : `<li class="fila-ajuste__vacia">${esIngreso ? 'No hay ingresos en la plantilla.' : 'No hay gastos fijos en la plantilla.'}</li>`;

  return `
    <div class="panel__cabecera">
      <p class="panel__detalle">${escaparHtml(detalle)}</p>
      <button
        type="button"
        class="boton boton--secundario boton--sm"
        data-accion="abrir-nueva-plantilla"
        data-tipo="${tipo}"
      >${icono('mas')}<span>Agregar</span></button>
    </div>
    <ul class="lista-ajustes">${filas}</ul>`;
}

/* 6. Presupuestos base */
function seccionPresupuestosBase(ajustes) {
  const categorias = categoriasOrdenadas(ajustes).filter((categoria) => !categoria.archivada);
  const monedaBase = ajustes.monedaBase;

  if (categorias.length === 0) {
    return '<p class="panel__detalle">No hay categorías activas para presupuestar.</p>';
  }

  const filas = categorias.map((categoria) => {
    const id = escaparHtml(categoria.id);
    const nombre = escaparHtml(categoria.nombre);
    const color = /^#[0-9a-f]{6}$/i.test(categoria.color ?? '') ? categoria.color : COLOR_CATEGORIA_DEFAULT;
    const valor = ajustes.presupuestosBase?.[categoria.id] ?? 0;

    return `
      <li class="fila-ajuste">
        <span class="celda-categoria">
          <span class="punto-color" style="--color-punto: ${color}" aria-hidden="true"></span>
          <span class="fila-ajuste__nombre">${nombre}</span>
        </span>
        <span class="campo-monto-base">
          <input
            class="entrada entrada--monto entrada--compacta"
            type="text"
            inputmode="decimal"
            autocomplete="off"
            id="presupuesto-base-${id}"
            data-presupuesto-base="${id}"
            value="${escaparHtml(montoParaInput(valor))}"
            aria-label="Presupuesto base de ${nombre} en ${escaparHtml(monedaBase)}"
          />
          <span class="celda-moneda">${escaparHtml(monedaBase)}</span>
        </span>
      </li>`;
  }).join('');

  return `
    <p class="panel__detalle">Valor inicial de cada categoría al crear un mes nuevo. Editar acá no modifica meses ya creados; los presupuestos de cada mes se editan en la vista Mes.</p>
    <ul class="lista-ajustes lista-ajustes--separada">${filas}</ul>`;
}

/* 7. Regla de inversión */
function seccionReglaGlobal(ajustes) {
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
        <label class="campo__etiqueta" for="regla-global-valor">Valor <span id="regla-global-unidad">(<span class="unidad-regla unidad-regla--fijo">${monedaBase}</span><span class="unidad-regla unidad-regla--porcentaje">%</span>)</span></label>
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

/* 8. Cotizaciones */
function seccionCotizaciones(estado) {
  const { ajustes } = estado.datos;
  const { cotizaciones } = estado.ui;
  const tasasBase = ajustes.tasas.base;

  const tasas = Object.entries(ajustes.tasas.rates)
    .filter(([codigo]) => codigo !== tasasBase)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([codigo, valor]) => `
      <li class="cifra-fila">
        <span>1 ${escaparHtml(tasasBase)}</span>
        <span class="cifra">${formatearTasa(valor)} ${escaparHtml(codigo)}</span>
      </li>`)
    .join('');

  const actualizado = ajustes.tasas.actualizado
    ? formatearFechaHora(ajustes.tasas.actualizado)
    : 'Sin consultar a la API todavía';

  let estadoApi = `Última actualización: <strong>${escaparHtml(actualizado)}</strong>`;
  if (cotizaciones?.cargando) {
    estadoApi = 'Actualizando cotizaciones…';
  } else if (cotizaciones?.error) {
    estadoApi = `<span class="texto-negativo">${escaparHtml(cotizaciones.error)}</span>`;
  }

  const minutos = Math.round(INTERVALO_COTIZACIONES_MS / 60000);

  return `
    <div class="panel__cabecera">
      <div>
        <p class="panel__dato" role="status">${estadoApi}</p>
        <p class="panel__detalle">Fuente: exchangerate.fun (base ${escaparHtml(tasasBase)}). Se refrescan automáticamente cada ${minutos} minutos y al iniciar la app. Si la API falla, se usan las últimas tasas guardadas.</p>
      </div>
      <button
        type="button"
        class="boton boton--secundario boton--sm"
        data-accion="actualizar-cotizaciones"
        ${cotizaciones?.cargando ? 'disabled' : ''}
      >${cotizaciones?.cargando ? 'Actualizando…' : 'Actualizar ahora'}</button>
    </div>
    <ul class="cifra-lista">${tasas || '<li class="fila-ajuste__vacia">No hay tasas guardadas.</li>'}</ul>`;
}

/* 9. Datos */
function seccionDatos(estado) {
  const { ajustes, meses, version } = estado.datos;
  const clavesMeses = Object.keys(meses).sort();
  const mesesTexto = clavesMeses.length === 0
    ? 'Ningún mes registrado'
    : `${clavesMeses.length} ${clavesMeses.length === 1 ? 'mes registrado' : 'meses registrados'} · último: ${etiquetaMes(clavesMeses[clavesMeses.length - 1])}`;
  const anios = [...new Set(clavesMeses.map((clave) => partesMes(clave)?.anio).filter(Boolean))];
  const cantidadGastos = clavesMeses.reduce((total, clave) => total + (meses[clave]?.gastos?.length ?? 0), 0);

  return `
    <div class="datos-resumen">
      <p class="panel__dato">${escaparHtml(mesesTexto)}</p>
      <p class="panel__detalle">${anios.length ? `Años con datos: ${anios.map((anio) => `<span class="cifra">${anio}</span>`).join(' · ')}` : 'Sin años con datos'} · Gastos variables: <span class="cifra">${cantidadGastos}</span> · Moneda base: <span class="cifra">${escaparHtml(ajustes.monedaBase)}</span> · Versión del esquema: <span class="cifra">${version}</span></p>
    </div>
    <div class="acciones-ajustes">
      <button type="button" class="boton boton--secundario" data-accion="exportar-backup">Descargar backup JSON</button>
      <button type="button" class="boton boton--secundario" data-accion="exportar-csv">Exportar CSV de gastos</button>
      <button
        type="button"
        class="boton boton--secundario"
        data-accion="elegir-backup"
        aria-describedby="ayuda-restaurar-backup"
      >Restaurar backup JSON</button>
      <input
        type="file"
        id="backup-archivo"
        accept=".json,application/json"
        hidden
      />
    </div>
    <p class="panel__detalle" id="ayuda-restaurar-backup">Restaurar un backup reemplaza todos los datos actuales por los del archivo. Se valida y migra antes de guardar.</p>
    <div class="zona-peligro">
      <div>
        <p class="panel__dato">Borrar todo</p>
        <p class="panel__detalle">Reinicia meses, movimientos, plantillas, presupuestos, categorías personalizadas y monedas a los valores por defecto. Antes descarga automáticamente un backup JSON.</p>
      </div>
      <button type="button" class="boton boton--peligro" data-accion="abrir-modal-borrar-todo">Borrar todo</button>
    </div>`;
}

export function renderVistaAjustes(contenedor, estado) {
  const memoriaFoco = capturarFoco(contenedor);
  const { ajustes } = estado.datos;
  const plantillaIngresos = ajustes.plantillaIngresos ?? [];
  const plantillaFijos = ajustes.plantillaFijos ?? [];

  contenedor.innerHTML = `
    <section class="vista" aria-labelledby="titulo-ajustes">
      <header class="vista__cabecera">
        <div>
          <p class="vista__sobretitulo">Configuración</p>
          <h1 class="vista__titulo" id="titulo-ajustes">Ajustes</h1>
          <p class="vista__descripcion">Todo se guarda en este navegador. Los cambios se aplican al instante.</p>
        </div>
      </header>

      <div class="paneles paneles--ajustes">
        ${tarjeta('ajustes-monedas', 'Moneda base y monedas', seccionMonedas(ajustes), { ancha: true })}
        ${tarjeta('ajustes-categorias', 'Categorías', seccionCategorias(estado), { ancha: true })}
        ${tarjeta('ajustes-tema', 'Apariencia', seccionTema(ajustes))}
        ${tarjeta('ajustes-plantilla-ingresos', 'Plantilla de ingresos', panelPlantilla(estado, {
          tipo: 'ingreso',
          titulo: 'Plantilla de ingresos',
          detalle: 'Los ingresos recurrentes de la plantilla se precargan en cada mes nuevo.',
          lista: plantillaIngresos,
          monedaBase: ajustes.monedaBase,
        }))}
        ${tarjeta('ajustes-plantilla-fijos', 'Plantilla de gastos fijos', panelPlantilla(estado, {
          tipo: 'fijo',
          titulo: 'Plantilla de gastos fijos',
          detalle: 'Los gastos fijos de la plantilla se precargan en cada mes nuevo, siempre en moneda base.',
          lista: plantillaFijos,
          monedaBase: ajustes.monedaBase,
        }))}
        ${tarjeta('ajustes-presupuestos', 'Presupuestos base', seccionPresupuestosBase(ajustes), { ancha: true })}
        ${tarjeta('ajustes-regla', 'Regla de inversión', seccionReglaGlobal(ajustes))}
        ${tarjeta('ajustes-cotizaciones', 'Cotizaciones', seccionCotizaciones(estado), { ancha: true })}
        ${tarjeta('ajustes-datos', 'Datos', seccionDatos(estado), { ancha: true })}
      </div>
    </section>`;

  restaurarFoco(contenedor, memoriaFoco);
}
