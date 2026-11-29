/**
 * Column spans for a 3-column grid with no empty cells: a wide item shrinks
 * to fit what is left of its row, and the last item stretches to fill its row.
 */
export function bentoSpans(items: { size?: string }[]): number[] {
  const want = items.map((it, i) => (it.size === 'large' || it.size === 'medium' || (i === 0 && !it.size) ? 2 : 1))
  const spans: number[] = []
  let used = 0
  for (let i = 0; i < want.length; i++) {
    const remaining = 3 - used
    // a wide item shrinks to fit the row; the last item stretches to close it
    const span = i === want.length - 1 ? remaining : Math.min(want[i], remaining)
    spans.push(span)
    used = (used + span) % 3
  }
  return spans
}
