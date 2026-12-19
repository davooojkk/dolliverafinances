/**
 * Vista Fijos: gastos fijos del mes y pendientes de meses anteriores.
 * Hito 1: estructura de la vista y estado vacío.
 */

import { etiquetaMes } from '../../util/fechas.js';
import { estadoVacio } from '../componentes/estado-vacio.js';

export function renderVistaFijos(contenedor, estado) {
  const nombreMes = etiquetaMes(estado.ui.mes);

  contenedor.innerHTML = `
    <section class="vista" aria-labelledby="titulo-fijos">
      <header class="vista__cabecera">
        <div>
          <p class="vista__sobretitulo">Gastos recurrentes</p>
          <h1 class="vista__titulo" id="titulo-fijos">Fijos · ${nombreMes}</h1>
        </div>
      </header>
      <div class="tarjeta">
        ${estadoVacio({
          icono: 'fijos',
          titulo: 'Todavía no hay gastos fijos cargados',
          detalle: 'Los gastos fijos del mes, su estado de pago y los pendientes de meses anteriores se habilitan en una próxima etapa.',
        })}
      </div>
    </section>`;
}
