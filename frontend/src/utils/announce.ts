// Lo que el lector de pantalla debe leer en voz alta (como AccessibilityInfo.announceForAccessibility en el
// celular): una zona `aria-live` escondida, compartida por toda la app.
let region: HTMLElement | null = null;

export function announce(text: string) {
  if (!region) {
    region = document.createElement('div');
    region.setAttribute('aria-live', 'polite');
    region.setAttribute('role', 'status');
    region.className = 'sr-only';
    document.body.appendChild(region);
  }
  const el = region;
  // Vaciar primero: así se vuelve a leer aunque el texto sea el mismo.
  el.textContent = '';
  setTimeout(() => {
    el.textContent = text;
  }, 50);
}
