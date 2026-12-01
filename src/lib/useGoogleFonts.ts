import { useEffect, useRef } from 'react'

const DEFAULT_FONTS = new Set(['DM Sans', 'JetBrains Mono', 'Bricolage Grotesque'])
const loadedFonts = new Set<string>()

// Google Fonts rejects the whole request if a listed weight does not exist
// (e.g. "DM Serif Display" has only 400), so load the plain family, which
// always works, plus a weighted request that may fail harmlessly.
function fontToGoogleUrls(fontName: string): string[] {
  const family = fontName.replace(/ /g, '+')
  return [
    `https://fonts.googleapis.com/css2?family=${family}&display=swap`,
    `https://fonts.googleapis.com/css2?family=${family}:wght@400;500;600;700&display=swap`,
    `https://fonts.googleapis.com/css2?family=${family}:ital,wght@0,300;0,400;0,500;0,600;0,700;0,800;1,400&display=swap`,
  ]
}

export function useGoogleFonts(fonts: string[]) {
  const prevRef = useRef<string[]>([])

  useEffect(() => {
    const unique = [...new Set(fonts)].filter(
      (f) => f && !DEFAULT_FONTS.has(f) && !loadedFonts.has(f)
    )

    if (unique.length === 0) return

    const links: HTMLLinkElement[] = []

    for (const font of unique) {
      if (document.querySelector(`link[data-openpage-font="${font}"]`)) {
        loadedFonts.add(font)
        continue
      }

      for (const href of fontToGoogleUrls(font)) {
        const link = document.createElement('link')
        link.rel = 'stylesheet'
        link.href = href
        link.setAttribute('data-openpage-font', font)
        document.head.appendChild(link)
        links.push(link)
      }
      loadedFonts.add(font)

      // Preload the font to prevent FOUT
      document.fonts.load(`16px "${font}"`).catch(() => {
        // Font load failed, no-op (CSS fallback will handle it)
      })
    }

    prevRef.current = fonts

    return () => {
      // Don't remove font links on unmount, they're cached and shared
    }
  }, [fonts.join(',')])  // eslint-disable-line react-hooks/exhaustive-deps
}
