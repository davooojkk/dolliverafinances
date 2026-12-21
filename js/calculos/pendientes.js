/**
 * Reglas puras de arrastre de pagos pendientes entre meses.
 * Un pendiente se deriva del mes existente inmediatamente anterior y se
 * recalcula ante cambios retroactivos, meses salteados o borrado de meses.
 */

import { esClaveMesValida } from '../util/fechas.js';
import { crearId } from '../util/id.js';

function esObjeto(valor) {
  return Boolean(valor) && typeof valor === 'object' && !Array.isArray(valor);
}

function aEntero(valor) {
  const numero = Number(valor);
  return Number.isFinite(numero) ? Math.round(numero) : 0;
}

function texto(valor, porDefecto) {
  return typeof valor === 'string' && valor.trim() ? valor.trim() : porDefecto;
}

/** Identifica una deuda por su mes y fijo de origen. */
function claveOrigen(pendiente) {
  const mesOrigen = typeof pendiente?.mesOrigen === 'string' ? pendiente.mesOrigen : '';
  const gastoFijoId = typeof pendiente?.gastoFijoId === 'string' ? pendiente.gastoFijoId : '';
  if (gastoFijoId) return `fijo:${mesOrigen}:${gastoFijoId}`;
  return `suelto:${mesOrigen}:${texto(pendiente?.nombre, 'Pendiente')}:${aEntero(pendiente?.monto)}`;
}

function obligacionDesdeFijo(fijo, claveMes) {
  return {
    mesOrigen: claveMes,
    gastoFijoId: typeof fijo.id === 'string' ? fijo.id : '',
    nombre: texto(fijo.nombre, 'Gasto fijo'),
    monto: aEntero(fijo.monto),
  };
}

function obligacionDesdePendiente(pendiente) {
  return {
    mesOrigen: typeof pendiente.mesOrigen === 'string' ? pendiente.mesOrigen : '',
    gastoFijoId: typeof pendiente.gastoFijoId === 'string' ? pendiente.gastoFijoId : '',
    nombre: texto(pendiente.nombre, 'Pendiente'),
    monto: aEntero(pendiente.monto),
  };
}

/**
 * Pendientes impagos que un mes entrega al siguiente mes existente:
 * sus gastos fijos impagos y sus propios pendientes todavía impagos.
 */
function obligacionesArrastradas(mesAnterior) {
  if (!esObjeto(mesAnterior)) return [];

  const obligaciones = [];

  for (const fijo of mesAnterior.gastosFijos ?? []) {
    if (!esObjeto(fijo) || fijo.pagado === true) continue;
    obligaciones.push(obligacionDesdeFijo(
      fijo,
      typeof mesAnterior.clave === 'string' ? mesAnterior.clave : '',
    ));
  }

  for (const pendiente of mesAnterior.pagosPendientes ?? []) {
    if (!esObjeto(pendiente) || pendiente.fechaPago) continue;
    obligaciones.push(obligacionDesdePendiente(pendiente));
  }

  return obligaciones;
}

/** Pendientes iniciales de un mes recién creado a partir del mes anterior. */
export function pendientesArrastrados(mesAnterior) {
  return obligacionesArrastradas(mesAnterior).map((obligacion) => ({
    id: crearId(),
    ...obligacion,
    fechaPago: null,
  }));
}

function pendienteIgual(anterior, nueva) {
  return anterior?.id === nueva.id
    && anterior?.mesOrigen === nueva.mesOrigen
    && anterior?.gastoFijoId === nueva.gastoFijoId
    && anterior?.nombre === nueva.nombre
    && anterior?.monto === nueva.monto
    && (anterior?.fechaPago ?? null) === nueva.fechaPago;
}

function listasIguales(anteriores, nuevas) {
  if (anteriores.length !== nuevas.length) return false;
  return nuevas.every((nueva, indice) => pendienteIgual(anteriores[indice], nueva));
}

/**
 * Recalcula `pagosPendientes` de todos los meses existentes, en orden de mes.
 *
 * Reglas:
 * - El mes existente siguiente hereda los fijos impagos y los pendientes
 *   impagos del anterior (los meses salteados no cortan el arrastre).
 * - Editar, pagar, desmarcar o eliminar un fijo, o pagar/desmarcar un pendiente
 *   en un mes anterior se refleja en todos los meses posteriores.
 * - Cada mes conserva el `id` y la `fechaPago` de los pendientes que siguen
 *   activos; los activos que dejan de corresponder se eliminan.
 * - Los pendientes ya pagados se conservan como historial aunque su origen
 *   desaparezca; si se desmarcan, vuelven al recálculo normal.
 * - Eliminar un mes intermedio no pierde los pendientes de los meses
 *   posteriores; volver a crearlo los recalcula.
 */
export function sincronizarPendientes(meses) {
  if (!esObjeto(meses)) return {};

  const claves = Object.keys(meses)
    .filter((clave) => esClaveMesValida(clave) && esObjeto(meses[clave]))
    .sort();

  let acarreo = [];
  let resultado = meses;
  let hayCambios = false;

  for (const clave of claves) {
    const mes = meses[clave];

    const existentes = new Map();
    const listaAnterior = Array.isArray(mes.pagosPendientes) ? mes.pagosPendientes : [];
    for (const pendiente of listaAnterior) {
      if (!esObjeto(pendiente)) continue;
      const clavePendiente = claveOrigen(pendiente);
      if (!existentes.has(clavePendiente)) existentes.set(clavePendiente, pendiente);
    }

    const nuevos = [];
    const vistas = new Set();
    for (const obligacion of acarreo) {
      const clavePendiente = claveOrigen(obligacion);
      if (vistas.has(clavePendiente)) continue;
      vistas.add(clavePendiente);

      const previo = existentes.get(clavePendiente);
      const fechaPago = typeof previo?.fechaPago === 'string' && previo.fechaPago
        ? previo.fechaPago
        : null;

      nuevos.push({
        id: typeof previo?.id === 'string' && previo.id ? previo.id : crearId(),
        mesOrigen: obligacion.mesOrigen,
        gastoFijoId: obligacion.gastoFijoId,
        nombre: obligacion.nombre,
        monto: obligacion.monto,
        fechaPago,
      });
    }

    // Los pagos ya registrados son historial: se conservan aunque su origen
    // se haya pagado, editado o eliminado después. Al desmarcarlos, el
    // pendiente vuelve a quedar sujeto al recálculo normal.
    const conservadas = new Set(vistas);
    for (const pendiente of listaAnterior) {
      if (!esObjeto(pendiente) || !pendiente.fechaPago) continue;
      const clavePendiente = claveOrigen(pendiente);
      if (conservadas.has(clavePendiente)) continue;
      conservadas.add(clavePendiente);
      nuevos.push({
        id: typeof pendiente.id === 'string' && pendiente.id ? pendiente.id : crearId(),
        mesOrigen: typeof pendiente.mesOrigen === 'string' ? pendiente.mesOrigen : '',
        gastoFijoId: typeof pendiente.gastoFijoId === 'string' ? pendiente.gastoFijoId : '',
        nombre: texto(pendiente.nombre, 'Pendiente'),
        monto: aEntero(pendiente.monto),
        fechaPago: pendiente.fechaPago,
      });
    }

    if (!listasIguales(listaAnterior, nuevos)) {
      if (!hayCambios) {
        resultado = { ...meses };
        hayCambios = true;
      }
      resultado[clave] = { ...mes, pagosPendientes: nuevos };
    }

    const siguiente = [];
    for (const fijo of mes.gastosFijos ?? []) {
      if (!esObjeto(fijo) || fijo.pagado === true) continue;
      siguiente.push(obligacionDesdeFijo(fijo, clave));
    }
    for (const pendiente of nuevos) {
      if (pendiente.fechaPago) continue;
      siguiente.push(obligacionDesdePendiente(pendiente));
    }
    acarreo = siguiente;
  }

  return resultado;
}
