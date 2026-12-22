// The background of a captured region: the colour most of its pixels have. A scroll (scrollFx, jump.scroll) hides the
// region under this colour before it draws the moving content, so a dark product stays dark between the old content
// fading out and the new one fading in.
export function dominantColor(rgba: ArrayLike<number>): string {
  const n = new Map<number, number>()
  let best = 0, most = 0
  for (let i = 0; i + 3 < rgba.length; i += 4) {
    const c = (rgba[i] << 16) | (rgba[i + 1] << 8) | rgba[i + 2], k = (n.get(c) ?? 0) + 1
    n.set(c, k)
    if (k > most) { most = k; best = c }
  }
  return `rgb(${best >> 16}, ${(best >> 8) & 255}, ${best & 255})`
}
