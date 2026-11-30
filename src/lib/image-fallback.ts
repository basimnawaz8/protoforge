/**
 * Gemini sometimes invents image URLs (for example Unsplash photo ids that do
 * not exist), which leaves broken-image icons in the design. When an image
 * inside the canvas fails to load, swap in a neutral placeholder instead.
 */

const PLACEHOLDER_SVG =
  `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600">` +
  `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">` +
  `<stop offset="0" stop-color="#d6d3d1"/><stop offset="1" stop-color="#a8a29e"/></linearGradient></defs>` +
  `<rect width="800" height="600" fill="url(#g)"/>` +
  `<g fill="none" stroke="#f5f5f4" stroke-width="10" stroke-linejoin="round" opacity="0.8">` +
  `<rect x="330" y="235" width="140" height="110" rx="12"/><path d="M345 330l40-45 30 30 20-20 25 35"/></g></svg>`

export const IMAGE_PLACEHOLDER = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(PLACEHOLDER_SVG)}`

function onImageError(event: Event) {
  const img = event.target
  if (!(img instanceof HTMLImageElement) || img.dataset.fallbackApplied) return
  img.dataset.fallbackApplied = 'true'
  img.dataset.originalSrc = img.currentSrc || img.src
  img.removeAttribute('srcset')
  img.src = IMAGE_PLACEHOLDER
}

const attached = new WeakSet<HTMLElement>()

/** Callback ref: replaces images that fail to load inside the element. */
export function attachImageFallback(el: HTMLElement | null) {
  if (!el || attached.has(el)) return
  attached.add(el)
  // 'error' does not bubble, so listen in the capture phase.
  el.addEventListener('error', onImageError, true)
}
