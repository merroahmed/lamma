import type { Layout } from './film'

/** One card of giant type. Rows rise out of a slit, word by word, and leave the same way. */
type Row = { text: string; at: number; y: number; tallY: number }
type Card = { from: number; to: number; size: number; tall: number; rows: Row[]; out: string; over: string; accent: string; hold?: boolean }
const INK = '#292522', WHITE = '#ffffff', TOMATO = '#d62828', ORANGE = '#f47b35'
/** `out` is the ink on the background, `over` the ink where a letter crosses a figure; ! and ؟ take the accent. */
export const TYPE: Card[] = [
  { from: .3, to: 1.5, size: .5, tall: .24, out: WHITE, over: TOMATO, accent: ORANGE, rows: [{ text: 'لَمّة', at: .3, y: .5, tallY: .34 }] },
  { from: 1.55, to: 3.72, size: .215, tall: .125, out: INK, over: WHITE, accent: ORANGE, rows: [{ text: 'هتتغدوا', at: 1.58, y: .47, tallY: .52 }, { text: 'إيه النهارده', at: 1.95, y: .665, tallY: .635 }, { text: 'يا حبايبي؟', at: 2.4, y: .855, tallY: .75 }] },
  { from: 4, to: 5, size: .265, tall: .14, out: INK, over: WHITE, accent: WHITE, hold: true, rows: [{ text: 'أي حاجة', at: 4.04, y: .5, tallY: .585 }, { text: 'يا ماما!', at: 4.25, y: .81, tallY: .745 }] },
  { from: 5, to: 6, size: .38, tall: .17, out: INK, over: WHITE, accent: TOMATO, hold: true, rows: [{ text: 'مش عارف!', at: 5.08, y: .68, tallY: .67 }] },
  { from: 6, to: 7, size: .29, tall: .14, out: WHITE, over: ORANGE, accent: WHITE, hold: true, rows: [{ text: 'اعملي أي حاجة', at: 6.04, y: .55, tallY: .6 }, { text: 'حلوة!', at: 6.32, y: .81, tallY: .74 }] },
  { from: 9.5, to: 10, size: .4, tall: .19, out: INK, over: INK, accent: TOMATO, hold: true, rows: [{ text: 'طماطم؟', at: 9.5, y: .72, tallY: .7 }] },
  { from: 10, to: 10.5, size: .4, tall: .19, out: INK, over: INK, accent: TOMATO, hold: true, rows: [{ text: 'بيض؟', at: 10, y: .72, tallY: .7 }] },
  { from: 10.5, to: 11, size: .4, tall: .19, out: INK, over: INK, accent: TOMATO, hold: true, rows: [{ text: 'لبن؟', at: 10.5, y: .72, tallY: .7 }] },
]

export async function loadType() {
  const f = new FontFace('Lalezar', 'url(/node_modules/@fontsource/lalezar/files/lalezar-arabic-400-normal.woff2)')
  document.fonts.add(await f.load())
}

const rise = (k: number) => 1 - (1 - Math.min(1, Math.max(0, k))) ** 4

/** Red is the ink, green the accent. Several exposures are added up for motion blur. */
export function drawType(c: HTMLCanvasElement, t: number, layout: Layout, shutter: number): Card {
  const x = c.getContext('2d')!, W = c.width, H = c.height, card = TYPE.find(k => t >= k.from - 1e-4 && t < k.to - 1e-4)
  x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; x.fillStyle = '#000'; x.fillRect(0, 0, W, H)
  if (!card) return TYPE[0]
  const N = 8, wide = layout === 'wide'
  x.globalCompositeOperation = 'lighter'; x.globalAlpha = 1 / N; x.textAlign = 'right'; x.textBaseline = 'alphabetic'; x.direction = 'rtl'
  // phones and squarer screens crop the sides of the frame, so type stays well inside it
  const room = W * (wide ? .72 : .76)
  for (const r of card.rows) {
    let px = H * (wide ? card.size : card.tall); x.font = `${px}px Lalezar`
    const full = x.measureText(r.text).width; if (full > room) { px *= room / full; x.font = `${px}px Lalezar` }
    const words = r.text.split(' '), gap = x.measureText(' ').width, widths = words.map(q => x.measureText(q).width), total = widths.reduce((a, b) => a + b, gap * (words.length - 1))
    const cy = H * (wide ? r.y : r.tallY), base = cy + px * .3
    for (let i = 0; i < N; i++) {
      const s = t + ((i + .5) / N - .5) * shutter; let rx = W / 2 + total / 2
      words.forEach((word, j) => {
        const k = rise((s - r.at - j * .07) / .42), leave = card.hold ? 0 : Math.min(1, Math.max(0, (s - card.to + .26 - j * .02) / .24)) ** 3
        const dy = (1 - k) * px * 1.55 - leave * px * 1.55
        x.save(); x.beginPath(); x.rect(0, cy - px * .72, W, px * 1.5); x.clip()
        const mark = /[!؟]$/.test(word) ? word.slice(-1) : '', body = mark ? word.slice(0, -1) : word, bw = x.measureText(body).width
        if (k > 0) { x.fillStyle = '#f00'; x.fillText(body, rx, base + dy); if (mark) { x.fillStyle = '#0f0'; x.fillText(mark, rx - bw, base + dy) } }
        x.restore(); rx -= widths[j] + gap
      })
    }
  }
  return card
}
