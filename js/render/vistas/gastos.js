/**
 * Vista Gastos: gastos variables del mes.
 * Hito 1: estructura de la vista y estado vacío.
 */

import { etiquetaMes } from '../../util/fechas.js';
import { estadoVacio } from '../componentes/estado-vacio.js';

export function renderVistaGastos(contenedor, estado) {
  const nombreMes = etiquetaMes(estado.ui.mes);

  contenedor.innerHTML = `
    <section class="vista" aria-labelledby="titulo-gastos">
      <header class="vista__cabecera">
        <div>
          <p class="vista__sobretitulo">Movimientos</p>
          <h1 class="vista__titulo" id="titulo-gastos">Gastos · ${nombreMes}</h1>
        </div>
      </header>
      <div class="tarjeta">
        ${estadoVacio({
          icono: 'gastos',
          titulo: 'Todavía no hay gastos cargados',
          detalle: 'La carga, edición, filtros y orden de los gastos variables se habilita en la próxima etapa.',
        })}
      </div>
    </section>`;
}
