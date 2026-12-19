/**
 * Preservación del foco y la selección al re-renderizar una vista.
 * Render es dueño del DOM; esto evita perder el cursor en inputs de filtros.
 */

function selectorDe(elemento) {
  if (elemento.id) return `#${CSS.escape(elemento.id)}`;

  const datos = [...elemento.attributes]
    .filter((atributo) => atributo.name.startsWith('data-'))
    .sort((a, b) => a.name.localeCompare(b.name));
  if (datos.length === 0) return null;

  const atributos = datos
    .map((atributo) => `[${atributo.name}="${CSS.escape(atributo.value)}"]`)
    .join('');
  return `${elemento.tagName.toLowerCase()}${atributos}`;
}

/** Guarda el elemento enfocado dentro del contenedor y su selección de texto. */
export function capturarFoco(contenedor) {
  const activo = document.activeElement;
  if (!activo || activo === contenedor || !contenedor?.contains?.(activo)) return null;

  const selector = selectorDe(activo);
  if (!selector) return null;

  let indice = 0;
  let seleccion = null;
  try {
    indice = Math.max(0, [...contenedor.querySelectorAll(selector)].indexOf(activo));
    if (
      typeof activo.selectionStart === 'number'
      && typeof activo.selectionEnd === 'number'
    ) {
      seleccion = [activo.selectionStart, activo.selectionEnd];
    }
  } catch {
    seleccion = null;
  }

  return { selector, indice, seleccion };
}

/** Devuelve el foco (y la selección) al elemento equivalente tras re-renderizar. */
export function restaurarFoco(contenedor, memoria) {
  if (!memoria?.selector || !contenedor) return;

  let coincidencias = [];
  try {
    coincidencias = [...contenedor.querySelectorAll(memoria.selector)];
  } catch {
    coincidencias = [];
  }

  const elemento = coincidencias[memoria.indice] ?? coincidencias[0];
  if (!elemento) {
    if (typeof contenedor.focus === 'function' && contenedor.tabIndex >= 0) {
      contenedor.focus({ preventScroll: true });
    }
    return;
  }

  elemento.focus({ preventScroll: true });

  if (memoria.seleccion && typeof elemento.setSelectionRange === 'function') {
    try {
      elemento.setSelectionRange(memoria.seleccion[0], memoria.seleccion[1]);
    } catch {
      // Algunos tipos de input no permiten selección de texto.
    }
  }
}
