/**
 * Font library: families served by Google Fonts (open licences, mostly SIL
 * OFL). Only names live in memory; a font file is requested when a preview
 * scrolls into view, and previews ask Google for just the glyphs of the
 * family name (`text=`), so browsing the list stays light.
 * Inter, Geist and Space Grotesk are intentionally excluded (design rules).
 */
export type FontCategory = 'serif' | 'sans' | 'display' | 'mono' | 'handwriting'

const LIST: Record<FontCategory, string[]> = {
  serif: [
    'Fraunces', 'Source Serif 4', 'Newsreader', 'Instrument Serif', 'Playfair Display', 'DM Serif Display', 'DM Serif Text',
    'Cormorant Garamond', 'Cormorant', 'EB Garamond', 'Libre Caslon Text', 'Libre Caslon Display', 'Libre Baskerville',
    'Lora', 'Merriweather', 'Crimson Pro', 'Crimson Text', 'Spectral', 'Literata', 'Young Serif', 'Gloock', 'Bodoni Moda',
    'Gilda Display', 'Marcellus', 'Italiana', 'Cardo', 'Old Standard TT', 'PT Serif', 'Noto Serif', 'Noto Serif JP',
    'Shippori Mincho', 'Zen Old Mincho', 'Sorts Mill Goudy', 'Rufina', 'Brygada 1918', 'Petrona', 'Besley', 'Alegreya',
    'Vollkorn', 'Bitter', 'Roboto Serif', 'Gelasio', 'Domine', 'Frank Ruhl Libre', 'Castoro', 'Instrument Serif', 'Prata',
    'Abhaya Libre', 'Junicode', 'Linden Hill', 'Fanwood Text', 'Rosarivo', 'Trirong', 'Hahmlet',
  ],
  sans: [
    'Instrument Sans', 'DM Sans', 'Manrope', 'Outfit', 'Figtree', 'Albert Sans', 'Urbanist', 'Onest', 'Plus Jakarta Sans',
    'Work Sans', 'Libre Franklin', 'IBM Plex Sans', 'Public Sans', 'Archivo', 'Schibsted Grotesk', 'Hanken Grotesk',
    'Familjen Grotesk', 'Bricolage Grotesque', 'Darker Grotesque', 'Red Hat Display', 'Red Hat Text', 'Mulish', 'Nunito',
    'Nunito Sans', 'Karla', 'Jost', 'Lato', 'Montserrat', 'Poppins', 'Lexend', 'Sora', 'Epilogue', 'Rubik', 'Barlow',
    'Barlow Condensed', 'Atkinson Hyperlegible', 'Source Sans 3', 'Noto Sans', 'Noto Sans JP', 'Open Sans', 'Raleway',
    'Kumbh Sans', 'Be Vietnam Pro', 'Golos Text', 'Geologica', 'Wix Madefor Text', 'Reddit Sans', 'Afacad', 'Gantari',
    'Mona Sans', 'Hubot Sans', 'Anek Latin', 'Encode Sans', 'Chivo', 'Overpass', 'Cabin', 'Asap', 'Heebo', 'Assistant',
    'M PLUS 1p', 'Zen Kaku Gothic New', 'Sarabun', 'Tenor Sans', 'Questrial', 'Commissioner', 'Readex Pro', 'Funnel Sans',
  ],
  display: [
    'Syne', 'Unbounded', 'Archivo Black', 'Anton', 'Bebas Neue', 'Big Shoulders Display', 'League Spartan', 'Dela Gothic One',
    'Righteous', 'Rubik Mono One', 'Abril Fatface', 'Alfa Slab One', 'Bowlby One', 'Chivo Mono', 'Fjalla One', 'Oswald',
    'Teko', 'Six Caps', 'Tilt Warp', 'Bagel Fat One', 'Climate Crisis', 'Monoton', 'Bungee', 'Shrikhand', 'Yeseva One',
    'Ultra', 'Black Ops One', 'Krona One', 'Michroma', 'Orbitron', 'Lexend Zetta', 'Major Mono Display', 'Funnel Display',
    'Bodoni Moda SC', 'Playfair Display SC', 'Poiret One', 'Cinzel', 'Cinzel Decorative', 'Limelight', 'Fascinate',
  ],
  mono: [
    'JetBrains Mono', 'IBM Plex Mono', 'Space Mono', 'DM Mono', 'Fira Code', 'Source Code Pro', 'Roboto Mono', 'Red Hat Mono',
    'Martian Mono', 'Azeret Mono', 'Spline Sans Mono', 'Sometype Mono', 'Victor Mono', 'Anonymous Pro', 'Courier Prime', 'Overpass Mono',
  ],
  handwriting: [
    'Caveat', 'Kalam', 'Patrick Hand', 'Shadows Into Light', 'Homemade Apple', 'Nothing You Could Do', 'Reenie Beanie',
    'Gochi Hand', 'Dancing Script', 'Pacifico', 'Satisfy', 'Sacramento', 'Allura', 'Great Vibes',
  ],
}

export interface FontEntry {
  family: string
  category: FontCategory
}

export const FONT_LIBRARY: FontEntry[] = (() => {
  const seen = new Set<string>()
  const out: FontEntry[] = []
  for (const [category, fams] of Object.entries(LIST) as [FontCategory, string[]][]) {
    for (const family of fams) {
      if (seen.has(family)) continue
      seen.add(family)
      out.push({ family, category })
    }
  }
  return out
})()

export const FONT_CATEGORIES: FontCategory[] = ['serif', 'sans', 'display', 'mono', 'handwriting']

export function searchFonts(query: string, category?: FontCategory | 'all'): FontEntry[] {
  const q = query.trim().toLowerCase()
  return FONT_LIBRARY.filter((f) => (!category || category === 'all' || f.category === category) && (!q || f.family.toLowerCase().includes(q)))
}

const requested = new Set<string>()
/** Loads only the glyphs needed to preview a family's own name. */
export function loadFontPreview(family: string): void {
  if (requested.has(family) || typeof document === 'undefined') return
  requested.add(family)
  const link = document.createElement('link')
  link.rel = 'stylesheet'
  link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(family).replace(/%20/g, '+')}&text=${encodeURIComponent(family + 'Aa')}&display=swap`
  document.head.appendChild(link)
}
