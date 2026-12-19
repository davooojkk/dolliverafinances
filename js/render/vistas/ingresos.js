/**
 * Vista Ingresos: ingresos recurrentes y extra del mes.
 * Hito 1: estructura de la vista y estado vacío.
 */

import { etiquetaMes } from '../../util/fechas.js';
import { estadoVacio } from '../componentes/estado-vacio.js';

export function renderVistaIngresos(contenedor, estado) {
  const nombreMes = etiquetaMes(estado.ui.mes);

  contenedor.innerHTML = `
    <section class="vista" aria-labelledby="titulo-ingresos">
      <header class="vista__cabecera">
        <div>
          <p class="vista__sobretitulo">Entradas</p>
          <h1 class="vista__titulo" id="titulo-ingresos">Ingresos · ${nombreMes}</h1>
        </div>
      </header>
      <div class="tarjeta">
        ${estadoVacio({
          icono: 'ingresos',
          titulo: 'Todavía no hay ingresos cargados',
          detalle: 'Los ingresos recurrentes y los extra del mes se habilitan en una próxima etapa.',
        })}
      </div>
    </section>`;
}
