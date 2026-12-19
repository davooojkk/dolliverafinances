/**
 * Vista Historial: resumen anual de meses registrados.
 * Hito 1: estructura de la vista y estado vacío.
 */

import { estadoVacio } from '../componentes/estado-vacio.js';

export function renderVistaHistorial(contenedor) {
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
        })}
      </div>
    </section>`;
}
