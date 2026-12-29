/** Returns true when standard or Safari-prefixed fullscreen mode is currently active. */
export const isDocumentFullscreen = (): boolean => {
  if (typeof document === 'undefined') return false;
  if (document.fullscreenElement) return true;
  if ('webkitFullscreenElement' in document) {
    return Boolean(document.webkitFullscreenElement);
  }
  return false;
};

/** Exits fullscreen via standard or Safari-prefixed document APIs when available. */
export const exitDocumentFullscreen = (): void => {
  if (typeof document === 'undefined') return;
  if (typeof document.exitFullscreen === 'function') {
    void document.exitFullscreen();
    return;
  }
  if ('webkitExitFullscreen' in document && typeof document.webkitExitFullscreen === 'function') {
    void document.webkitExitFullscreen();
  }
};

/** Requests fullscreen on an FMV viewport element via standard or Safari-prefixed APIs. */
export const enterElementFullscreen = (el: HTMLElement): void => {
  if (typeof el.requestFullscreen === 'function') {
    void el.requestFullscreen();
    return;
  }
  if ('webkitRequestFullscreen' in el && typeof el.webkitRequestFullscreen === 'function') {
    void el.webkitRequestFullscreen();
  }
};

/** Extracts the first dropped file from a DragEvent safely without unsafe casts. */
export const readDroppedFile = (event: DragEvent): File | undefined => {
  return event.dataTransfer?.files?.[0];
};
