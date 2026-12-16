/**
 * Small, dependency-free HTML parser for Stitch screen HTML.
 *
 * It runs in the browser and in Node (tests, server) without DOMParser.
 * It is tolerant rather than spec-complete: unclosed tags are closed by
 * their parent, void elements never take children, and <script>/<style>
 * content is kept as raw text so the importer can read the Tailwind config.
 */

export interface HtmlElement {
  type: 'element'
  tag: string
  attrs: Record<string, string>
  children: HtmlNode[]
  /** Character range in the source, used to keep the original markup. */
  start: number
  end: number
}
export interface HtmlText {
  type: 'text'
  text: string
}
export type HtmlNode = HtmlElement | HtmlText

const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr'])
const RAW = new Set(['script', 'style', 'textarea', 'title'])
/** Tags whose start implicitly closes an open <p>. */
const CLOSES_P = new Set(['address', 'article', 'aside', 'blockquote', 'div', 'dl', 'fieldset', 'footer', 'form', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'header', 'hr', 'main', 'nav', 'ol', 'p', 'pre', 'section', 'table', 'ul'])

const NAMED: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', copy: '©', reg: '®', trade: '™',
  hellip: '…', mdash: '—', ndash: '–', middot: '·', bull: '•', rarr: '→', larr: '←',
  rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', times: '×', euro: '€', pound: '£', deg: '°',
}

export function decodeEntities(s: string): string {
  if (!s.includes('&')) return s
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, ent: string) => {
    if (ent[0] === '#') {
      const code = ent[1] === 'x' || ent[1] === 'X' ? parseInt(ent.slice(2), 16) : parseInt(ent.slice(1), 10)
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : m
    }
    return NAMED[ent.toLowerCase()] ?? m
  })
}

function parseAttrs(src: string): Record<string, string> {
  const attrs: Record<string, string> = {}
  const re = /([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g
  let m: RegExpExecArray | null
  while ((m = re.exec(src))) {
    const name = m[1].toLowerCase()
    if (name in attrs) continue
    attrs[name] = decodeEntities(m[2] ?? m[3] ?? m[4] ?? '')
  }
  return attrs
}

export function parseHtml(html: string): HtmlElement {
  const root: HtmlElement = { type: 'element', tag: '#root', attrs: {}, children: [], start: 0, end: html.length }
  const stack: HtmlElement[] = [root]
  const top = () => stack[stack.length - 1]
  let i = 0
  const n = html.length

  const closeTo = (tag: string, at: number) => {
    for (let k = stack.length - 1; k > 0; k--) {
      if (stack[k].tag === tag) {
        while (stack.length > k) {
          const el = stack.pop()!
          el.end = at
        }
        return true
      }
    }
    return false
  }

  while (i < n) {
    const lt = html.indexOf('<', i)
    if (lt === -1) {
      top().children.push({ type: 'text', text: decodeEntities(html.slice(i)) })
      break
    }
    if (lt > i) top().children.push({ type: 'text', text: decodeEntities(html.slice(i, lt)) })

    if (html.startsWith('<!--', lt)) {
      const end = html.indexOf('-->', lt + 4)
      i = end === -1 ? n : end + 3
      continue
    }
    if (html[lt + 1] === '!' || html[lt + 1] === '?') {
      const end = html.indexOf('>', lt)
      i = end === -1 ? n : end + 1
      continue
    }
    if (html[lt + 1] === '/') {
      const end = html.indexOf('>', lt)
      const tag = html.slice(lt + 2, end === -1 ? n : end).trim().toLowerCase()
      closeTo(tag, end === -1 ? n : end + 1)
      i = end === -1 ? n : end + 1
      continue
    }
    const tagMatch = /^<([a-zA-Z][a-zA-Z0-9:-]*)/.exec(html.slice(lt, lt + 64))
    if (!tagMatch) {
      top().children.push({ type: 'text', text: '<' })
      i = lt + 1
      continue
    }
    const tag = tagMatch[1].toLowerCase()
    // find end of tag, respecting quotes
    let j = lt + tagMatch[0].length
    let quote: string | null = null
    for (; j < n; j++) {
      const c = html[j]
      if (quote) {
        if (c === quote) quote = null
      } else if (c === '"' || c === "'") quote = c
      else if (c === '>') break
    }
    const rawAttrs = html.slice(lt + tagMatch[0].length, j)
    const selfClosing = rawAttrs.trimEnd().endsWith('/')
    const el: HtmlElement = { type: 'element', tag, attrs: parseAttrs(selfClosing ? rawAttrs.trimEnd().slice(0, -1) : rawAttrs), children: [], start: lt, end: j + 1 }
    i = j + 1

    if (CLOSES_P.has(tag) && top().tag === 'p') closeTo('p', lt)
    if (tag === 'li' && top().tag === 'li') closeTo('li', lt)
    top().children.push(el)

    if (VOID.has(tag) || selfClosing) continue
    if (RAW.has(tag)) {
      const close = html.toLowerCase().indexOf(`</${tag}`, i)
      const stop = close === -1 ? n : close
      const content = html.slice(i, stop)
      if (content) el.children.push({ type: 'text', text: tag === 'script' || tag === 'style' ? content : decodeEntities(content) })
      const gt = close === -1 ? n : html.indexOf('>', close)
      i = gt === -1 ? n : gt + 1
      el.end = i
      continue
    }
    stack.push(el)
  }
  while (stack.length > 1) stack.pop()!.end = n
  return root
}

export function findAll(node: HtmlNode, pred: (el: HtmlElement) => boolean, out: HtmlElement[] = []): HtmlElement[] {
  if (node.type !== 'element') return out
  if (pred(node)) out.push(node)
  for (const c of node.children) findAll(c, pred, out)
  return out
}

export function findFirst(node: HtmlNode, pred: (el: HtmlElement) => boolean): HtmlElement | undefined {
  if (node.type !== 'element') return undefined
  if (pred(node)) return node
  for (const c of node.children) {
    const f = findFirst(c, pred)
    if (f) return f
  }
  return undefined
}

export function textContent(node: HtmlNode): string {
  if (node.type === 'text') return node.text
  if (node.tag === 'script' || node.tag === 'style') return ''
  if (node.tag === 'br') return '\n'
  return node.children.map(textContent).join('')
}

export function classList(el: HtmlElement): string[] {
  return (el.attrs.class ?? '').split(/\s+/).filter(Boolean)
}
