import { monedasValidas, categoriasValidas } from "../formulario/formData.js";
import { guardarGastos, importarGastos } from "../storage.js";

// array que guarda los gastos en objetos y una función que devuelve la misma array

let gastos = importarGastos(); // los gastos se importan desde local storage

/**
 * Devuelve una copia inmutable de todos los gastos.
 * @returns {Object[]} Copia de la lista de gastos.
 * Objetivo: exponer el estado sin permitir mutaciones externas.
 */
export function obtenerGastos() {
  const gastosObtenidos = gastos.map((gasto) => {
  return {...gasto}
  }); // función básica que utilizaremos bastante, simplemente para no perder inmutabilidad
  return gastosObtenidos;
};

/**
 * Valida los campos obligatorios de un gasto.
 * @param {Object} nuevoGasto - Gasto a validar.
 * @returns {boolean} true si monto, moneda, categoría, descripción y fecha son válidos.
 * Objetivo: impedir el alta o edición de datos incorrectos.
 */
export function validarGastos(nuevoGasto) { // para validar el gasto y no sobrecargar una funcion, codigo ya ajustado!
   const montoValido = Number.isFinite(nuevoGasto.monto) && nuevoGasto.monto > 0;
   const monedaValida = monedasValidas.includes(nuevoGasto.moneda);  
   const categoriaValida = categoriasValidas.includes(nuevoGasto.categoria);
   const descripcionValida = typeof nuevoGasto.descripcion === 'string' && nuevoGasto.descripcion.trim() !== '';
   const fechaValida = !(Number.isNaN(new Date(nuevoGasto.fecha).getTime()));

  return montoValido && monedaValida && categoriaValida && descripcionValida && fechaValida;
}; 

// creamos una función que nos permite agregar un nuevo gasto al array.

/**
 * Agrega un gasto validado con id único y lo persiste.
 * @param {Object} nuevoGasto - Gasto sin id.
 * @returns {boolean} true si se agregó; false si no era válido.
 * Objetivo: registrar un gasto de forma inmutable y guardarlo.
 */
export function agregarGastos(nuevoGasto) {
  if(!(validarGastos(nuevoGasto))) {
    return false;
  } 
  const addGasto = {...nuevoGasto, id: crypto.randomUUID(),}
  gastos = [...gastos, addGasto];
  guardarGastos(gastos);
  return true;
};

// con esta función seremos capaces de eliminar gastos del array.
/**
 * Elimina un gasto por id y persiste el cambio.
 * @param {string} id - Id del gasto.
 * @returns {boolean} true si se eliminó; false si no existía.
 * Objetivo: borrar un registro manteniendo el estado persistido.
 */
export function eliminarGastos(id) {
  const gastosNuevos = gastos.filter((g) => String(g.id) !== String(id));
  if(gastosNuevos.length < gastos.length) {
    gastos = gastosNuevos;
    guardarGastos(gastos)
    return true;
  }
      
  return false;
};

// aquí el usuario será capaz de editar los gastos del array
/**
 * Edita un gasto por id aplicando solo cambios válidos.
 * @param {string} id - Id del gasto.
 * @param {Object} cambios - Campos a modificar.
 * @returns {boolean} true si la edición fue válida y se guardó.
 * Objetivo: actualizar un gasto sin perder su id ni datos válidos.
 */
export function editarGastos(id, cambios) {
  let edicionValidada = false;
  const gastosEditados = gastos.map((g) => {
    if (String(g.id) === String(id)) {
      const gastoEditado = {
        ...g,
        ...cambios,
        id: g.id
      };
      if (validarGastos(gastoEditado) === true) {
          edicionValidada = true;
          return gastoEditado;
        }
        return g;
    };
        return g;
  });

  if(edicionValidada === true) {
    gastos = gastosEditados;
    guardarGastos(gastos);
  }

  return edicionValidada;
};

/**
 * Ordena los gastos por fecha descendente sin mutar el array.
 * @param {Object[]} gastos - Gastos a ordenar.
 * @returns {Object[]} Nuevo array ordenado.
 * Objetivo: mostrar primero los gastos más recientes.
 */
export function ordenarGastos(gastos) {
 return gastos.toSorted((a, b) => {
    return b.fecha.localeCompare(a.fecha);
  });
}
