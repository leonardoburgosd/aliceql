const EDITABLE_SELECTOR = 'input, textarea, [contenteditable=""], [contenteditable="true"]';

/**
 * Desactiva el menú contextual nativo del webview (Atrás, Actualizar,
 * Guardar como…, Imprimir…).
 *
 * Los menús propios de la aplicación (árbol de esquema, pestañas) siguen
 * funcionando: gestionan el evento por su cuenta y este listener se ejecuta
 * después de ellos, así que solo cancela el menú del navegador.
 *
 * En campos editables se mantiene el menú nativo para no perder Cortar/Copiar/
 * Pegar/Seleccionar todo.
 */
export function disableNativeContextMenu(): void {
  document.addEventListener('contextmenu', (event) => {
    const target = event.target as HTMLElement | null;

    if (target?.closest?.(EDITABLE_SELECTOR)) {
      return;
    }

    event.preventDefault();
  });
}
