/**
 * Preservación del foco y la selección al re-renderizar una vista.
 * Render es dueño del DOM; esto evita perder el cursor en inputs de filtros.
 */

/** Guarda el elemento enfocado dentro del contenedor y su selección de texto. */
export function capturarFoco(contenedor) {
  const activo = document.activeElement;
  if (!activo || !contenedor.contains(activo) || !activo.id) return null;

  let seleccion = null;
  try {
    if (typeof activo.selectionStart === 'number' && typeof activo.selectionEnd === 'number') {
      seleccion = [activo.selectionStart, activo.selectionEnd];
    }
  } catch {
    seleccion = null;
  }

  return { id: activo.id, seleccion };
}

/** Devuelve el foco (y la selección) al elemento con el mismo id tras re-renderizar. */
export function restaurarFoco(contenedor, memoria) {
  if (!memoria?.id) return;

  const elemento = contenedor.querySelector(`#${CSS.escape(memoria.id)}`);
  if (!elemento) return;

  elemento.focus({ preventScroll: true });

  if (memoria.seleccion && typeof elemento.setSelectionRange === 'function') {
    try {
      elemento.setSelectionRange(memoria.seleccion[0], memoria.seleccion[1]);
    } catch {
      // Algunos tipos de input no permiten selección de texto.
    }
  }
}
