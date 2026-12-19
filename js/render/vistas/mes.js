/**
 * Vista Mes: resumen financiero del mes seleccionado.
 * Hito 1: estructura de la vista y estado vacío.
 */

import { etiquetaMes } from '../../util/fechas.js';
import { estadoVacio } from '../componentes/estado-vacio.js';

export function renderVistaMes(contenedor, estado) {
  const clave = estado.ui.mes;
  const nombreMes = etiquetaMes(clave);
  const mesCreado = Boolean(estado.datos.meses[clave]);

  contenedor.innerHTML = `
    <section class="vista" aria-labelledby="titulo-mes">
      <header class="vista__cabecera">
        <div>
          <p class="vista__sobretitulo">Resumen del mes</p>
          <h1 class="vista__titulo" id="titulo-mes">${nombreMes}</h1>
        </div>
      </header>
      <div class="tarjeta">
        ${estadoVacio({
          icono: 'mes',
          titulo: mesCreado ? 'Mes creado, sin indicadores todavía' : `Sin datos en ${nombreMes}`,
          detalle: 'Acá van a aparecer los indicadores del mes, el presupuesto por categoría y el avance de la inversión.',
          nota: 'La carga de gastos, ingresos y fijos se habilita en las próximas etapas.',
        })}
      </div>
    </section>`;
}
