import { ordenarGastos } from "./gastos/gastos.js";

const bloqueGastos = document.querySelector(".gastos-list");


/**
 * Pinta la lista completa de gastos en el DOM.
 * @param {Object[]} gastos - Gastos a mostrar.
 * @returns {void}
 * Objetivo: reflejar el estado actual de los gastos en la vista.
 */
export function renderGastos(gastos) {
  bloqueGastos.innerHTML = "";
  const gastosOrdenados = ordenarGastos(gastos);

  gastosOrdenados.forEach((gasto) => {
    const tarjetaCreada = crearTarjeta(gasto)
    bloqueGastos.appendChild(tarjetaCreada);
  })

  // aprendiendo propagación de eventos, básicamente para reducir la cantidad de eventos que no aportan, reducimos esto 
  // a tan solo un eventListener que tendrá la propia lista y luego finalmente con event.target seleccionaremos el objetivo del evento!
}

/**
 * Crea el nodo DOM de una tarjeta de gasto.
 * @param {Object} gasto - Gasto con descripción, categoría, moneda, monto, fecha e id.
 * @returns {HTMLElement} Tarjeta lista para insertar en el DOM.
 * Objetivo: encapsular la creación visual de cada gasto.
 */
function crearTarjeta(gasto) { // ahora separamos las
  const tarjeta = document.createElement("div");
  const descripcion = document.createElement("p");
  const categoria = document.createElement("p");
  const moneda = document.createElement("span");
  const monto = document.createElement("span")
  const fecha = document.createElement("span");
  const eliminarBoton = document.createElement('button');
  const editarBoton = document.createElement('button');
  descripcion.innerText = gasto.descripcion;
  categoria.innerText = gasto.categoria;
  moneda.innerText = gasto.moneda;
  monto.innerText = gasto.monto;
  fecha.innerText = gasto.fecha.split('-').reverse().join('/');
  eliminarBoton.innerText = 'eliminar'
  eliminarBoton.dataset.id = gasto.id
  eliminarBoton.classList.add('eliminar')
  editarBoton.innerText = 'editar'
  editarBoton.dataset.id = gasto.id
  editarBoton.classList.add('editar')   
  tarjeta.append(descripcion, categoria, monto, moneda, fecha, eliminarBoton, editarBoton);

  return tarjeta;
}
