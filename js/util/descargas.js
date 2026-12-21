/**
 * Descarga de archivos generados en el navegador (backup JSON, CSV).
 */

/**
 * Dispara la descarga de un archivo de texto.
 * @param {string} contenido
 * @param {string} nombreArchivo
 * @param {string} tipoMime
 * @returns {boolean} `true` si se pudo iniciar la descarga.
 */
export function descargarArchivo(contenido, nombreArchivo, tipoMime = 'text/plain;charset=utf-8') {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return false;

  try {
    const blob = new Blob([contenido], { type: tipoMime });
    const url = URL.createObjectURL(blob);
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = nombreArchivo;
    enlace.rel = 'noopener';
    enlace.style.display = 'none';
    document.body.appendChild(enlace);
    enlace.click();
    enlace.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  } catch (error) {
    console.error('[descargas] No se pudo descargar el archivo.', error);
    return false;
  }
}
