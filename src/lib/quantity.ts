import { ING } from '../data/ingredients'
import type { RecipeIngredient, Unit } from '../data/types'

const nf = new Intl.NumberFormat('ar-EG', { maximumFractionDigits: 2, useGrouping: false })
export const num = (n: number) => nf.format(n)

type Forms = [string, string, string, string]
/** Egyptian counting: one, two, 3–10, 11+. */
const UNITS: Record<Exclude<Unit, 'piece' | 'pinch'>, Forms> = {
  g: ['جرام', 'جرام', 'جرام', 'جرام'],
  ml: ['مللي', 'مللي', 'مللي', 'مللي'],
  cup: ['كوباية', 'كوبايتين', 'كوبايات', 'كوباية'],
  tbsp: ['معلقة كبيرة', 'معلقتين كبار', 'معالق كبيرة', 'معلقة كبيرة'],
  tsp: ['معلقة صغيرة', 'معلقتين صغيرين', 'معالق صغيرة', 'معلقة صغيرة'],
  bunch: ['حزمة', 'حزمتين', 'حزم', 'حزمة'],
}
const FRACTIONS: [number, string][] = [[1 / 8, 'تمن'], [1 / 4, 'ربع'], [1 / 3, 'تلت'], [1 / 2, 'نص'], [2 / 3, 'تلتين'], [3 / 4, 'تلات تربع']]
const EPS = 1e-6

function nearest(n: number, allowed: number[]) {
  const whole = Math.floor(n + EPS)
  const options = [0, ...allowed, 1].map(f => whole + f).filter(v => v > EPS)
  return options.reduce((a, b) => (Math.abs(b - n) < Math.abs(a - n) - EPS ? b : a))
}

function count(n: number, f: Forms) {
  const whole = Math.floor(n + EPS), frac = n - whole
  const fr = frac < .01 ? '' : FRACTIONS.find(([v]) => Math.abs(v - frac) < .02)?.[1] ?? num(frac)
  const w = whole === 0 ? '' : whole === 1 ? f[0] : whole === 2 ? f[1] : whole <= 10 ? `${num(whole)} ${f[2]}` : `${num(whole)} ${f[3]}`
  if (!whole) return `${fr} ${f[0]}`
  return fr ? `${w} و${fr}` : w
}

export type Amount = { text: string; /** true when kitchen rounding moved the value by more than 4% */ approx: boolean; value: number; unit: Unit }

/** Scales one line of a recipe and expresses it the way a person would measure it. */
export function scale(ri: Pick<RecipeIngredient, 'id' | 'qty' | 'unit'>, from: number, to: number): Amount {
  let v = (ri.qty * to) / from, unit = ri.unit
  const done = (value: number, u: Unit, text: string): Amount => ({ text, unit: u, value, approx: Math.abs(value - v) / v > .04 })
  if (unit === 'pinch') return done(v, unit, 'رشة')

  if (unit === 'g' || unit === 'ml') {
    const step = v < 50 ? 5 : v < 250 ? 10 : v < 1000 ? 25 : 50
    const r = Math.max(5, Math.round(v / step) * step)
    if (r >= 1000) {
      const big = nearest(r / 1000, [1 / 4, 1 / 2, 3 / 4])
      const f: Forms = unit === 'g' ? ['كيلو', '٢ كيلو', 'كيلو', 'كيلو'] : ['لتر', '٢ لتر', 'لتر', 'لتر']
      // only speak in quarters when that is faithful; otherwise give the exact decimal
      if (Math.abs(big * 1000 - v) / v <= .02) return done(big * 1000, unit, count(big, f))
      return done(r, unit, `${num(r / 1000)} ${f[0]}`)
    }
    return done(r, unit, `${num(r)} ${UNITS[unit][0]}`)
  }

  if (unit === 'piece') {
    const f = ING[ri.id]?.forms ?? ['حبة', 'حبتين', 'حبات', 'حبة']
    // an egg, a clove or a whole fish cannot be measured in thirds
    const whole = ['egg', 'garlic', 'fish'].includes(ri.id) || !ING[ri.id]?.forms
    const r = whole ? Math.max(1, Math.round(v)) : Math.max(.25, v < 1 ? nearest(v, [1 / 4, 1 / 2, 3 / 4]) : nearest(v, [1 / 2]))
    return done(r, unit, count(r, f as Forms))
  }

  if (unit === 'bunch' && v < .2) return { text: 'كام عود', unit: 'pinch', value: v, approx: false }
  if (unit === 'bunch') { const r = Math.max(.25, nearest(v, [1 / 4, 1 / 3, 1 / 2, 2 / 3, 3 / 4])); return done(r, unit, count(r, UNITS.bunch)) }

  // spoons and cups: 3 tsp = 1 tbsp, 16 tbsp = 1 cup. Move to the unit that reads best.
  let tsp = v * (unit === 'cup' ? 48 : unit === 'tbsp' ? 3 : 1)
  const base = tsp
  unit = tsp >= 12 - EPS ? 'cup' : tsp >= 3 - EPS ? 'tbsp' : 'tsp'
  // a recipe written in spoons stays in spoons a little longer
  if (unit === 'cup' && ri.unit !== 'cup' && tsp < 24 - EPS) unit = 'tbsp'
  const per = unit === 'cup' ? 48 : unit === 'tbsp' ? 3 : 1
  const allowed = unit === 'cup' ? [1 / 4, 1 / 3, 1 / 2, 2 / 3, 3 / 4] : unit === 'tbsp' ? [1 / 2] : [1 / 8, 1 / 4, 1 / 3, 1 / 2, 2 / 3, 3 / 4]
  const r = nearest(tsp / per, allowed)
  if (unit === 'tsp' && tsp < .1) return { text: 'رشة', unit: 'pinch', value: v, approx: false }
  tsp = r * per
  return { text: count(r, UNITS[unit]), unit, value: r, approx: Math.abs(tsp - base) / base > .04 }
}

export function minutes(m: number) {
  if (!m) return 'من غير طبخ'
  if (m < 60) return `${num(m)} ${m >= 3 && m <= 10 ? 'دقايق' : 'دقيقة'}`
  const h = Math.floor(m / 60), r = m % 60
  const hs = h === 1 ? 'ساعة' : h === 2 ? 'ساعتين' : `${num(h)} ${h <= 10 ? 'ساعات' : 'ساعة'}`
  return !r ? hs : r === 30 ? `${hs} ونص` : r === 15 ? `${hs} وربع` : r === 45 ? `${hs} و${num(45)} دقيقة` : `${hs} و${num(r)} ${r <= 10 ? 'دقايق' : 'دقيقة'}`
}

export const plural = (n: number, one: string, two: string, few: string, many = one) => (n === 1 ? one : n === 2 ? two : n >= 3 && n <= 10 ? `${num(n)} ${few}` : `${num(n)} ${many}`)
export const people = (n: number) => (n === 1 ? 'فرد واحد' : n === 2 ? 'فردين' : n <= 10 ? `${num(n)} أفراد` : `${num(n)} فرد`)
