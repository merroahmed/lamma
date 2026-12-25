import { describe, expect, it } from 'vitest'
import { scale, minutes } from '../src/lib/quantity'
import { applyFilters, matchRecipe, NO_FILTERS, normalize, sortMatches } from '../src/lib/match'
import { existsSync } from 'node:fs'
import { PHOTOS } from '../src/data/photos'
import { RECIPE, RECIPES } from '../src/data/recipes'
import { CATEGORIES, ING, INGREDIENTS, STAPLES, SUBS } from '../src/data/ingredients'

const s = (id: string, qty: number, unit: any, from: number, to: number) => scale({ id, qty, unit }, from, to)

describe('serving sizes', () => {
  it.each([
    ['rice', 1.5, 'cup', 4, 8, '٣ كوبايات'], ['rice', 1.5, 'cup', 4, 2, 'تلات تربع كوباية'], ['rice', 2, 'cup', 4, 6, '٣ كوبايات'],
    ['rice', 2, 'cup', 4, 1, 'نص كوباية'], ['rice', 2, 'cup', 4, 5, 'كوبايتين ونص'],
    ['tomatopaste', 2, 'tbsp', 4, 1, 'معلقة صغيرة ونص'], ['cumin', 1, 'tsp', 4, 12, 'معلقة كبيرة'], ['vinegar', 4, 'tbsp', 4, 8, 'نص كوباية'],
    ['pasta', 500, 'g', 6, 12, 'كيلو'], ['chicken', 1200, 'g', 4, 5, 'كيلو ونص'], ['chicken', 1200, 'g', 4, 4, '١٫٢ كيلو'], ['mince', 500, 'g', 4, 1, '١٣٠ جرام'],
    ['milk', 1000, 'ml', 4, 6, 'لتر ونص'], ['onion', 1, 'piece', 4, 2, 'نص بصلة'], ['onion', 3, 'piece', 4, 4, '٣ بصلات'], ['tomato', 2, 'piece', 4, 4, 'طماطمتين'],
    ['garlic', 8, 'piece', 4, 8, '١٦ فص'], ['egg', 4, 'piece', 2, 1, 'بيضتين'],
  ] as const)('%s %s %s, %s→%s people = %s', (id, q, u, a, b, text) => expect(s(id, q, u, a, b).text).toBe(text))

  it('says so when it had to round an egg', () => { expect(s('egg', 1, 'piece', 6, 2)).toMatchObject({ text: 'بيضة', approx: true }) })
  it('is exact at the original size for every line of every recipe', () => {
    for (const r of RECIPES) for (const i of r.ingredients) expect(scale(i, r.serves, r.serves).approx, `${r.id}/${i.id}`).toBe(false)
  })
  it('never strays more than a quarter from the true amount, except indivisible pieces', () => {
    const toBase = { cup: 48, tbsp: 3, tsp: 1, g: 1, ml: 1, piece: 1, bunch: 1, pinch: 1 }
    for (const r of RECIPES) for (const i of r.ingredients) for (let n = 1; n <= 12; n++) {
      const a = scale(i, r.serves, n); if (a.unit === 'pinch' || i.unit === 'piece') continue
      const want = i.qty * n / r.serves * toBase[i.unit], got = a.value * toBase[a.unit]
      expect(Math.abs(got - want) / want, `${r.id}/${i.id} for ${n}: ${a.text}`).toBeLessThanOrEqual(i.unit === 'tsp' && want < .25 ? .34 : .26) // under a quarter teaspoon there is no finer spoon
    }
  })
  it('never shows NaN, zero or an ugly decimal', () => {
    for (const r of RECIPES) for (const i of r.ingredients) for (let n = 1; n <= 20; n++) expect(scale(i, r.serves, n).text).not.toMatch(/NaN|undefined|^٠ |٫\d{3}/)
  })
  it('writes time like a person', () => { expect(minutes(90)).toBe('ساعة ونص'); expect(minutes(10)).toBe('١٠ دقايق'); expect(minutes(65)).toBe('ساعة و٥ دقايق') })
})

describe('matching', () => {
  const shak = RECIPE.shakshuka
  it('full when everything required is there, ignoring optional items', () => expect(matchRecipe(shak, ['egg', 'tomato', 'onion', 'pepper', 'garlic', 'cumin'])).toMatchObject({ group: 'full', missing: [], score: 1 }))
  it('an optional garnish alone suggests nothing', () => { for (const r of RECIPES) if (r.ingredients.some(i => i.id === 'cinnamon' && i.optional)) expect(matchRecipe(r, ['cinnamon']).group).toBe('far') })
  it('near when one or two are missing', () => { const m = matchRecipe(shak, ['egg', 'tomato', 'onion', 'garlic']); expect(m.group).toBe('near'); expect(m.missing).toEqual(['pepper', 'cumin']) })
  it('swap when every gap can be covered', () => { const m = matchRecipe(RECIPE.rice, ['rice', 'vermicelli', 'butter']); expect(m.group).toBe('swap'); expect(m.swaps[0]).toMatchObject({ missing: 'ghee', use: 'butter' }) })
  it('far when too much is missing', () => expect(matchRecipe(RECIPE.koshari, ['tomato']).group).toBe('far'))
  it('salt and oil alone never suggest a dish', () => { for (const r of RECIPES) expect(matchRecipe(r, []).group).toBe('far') })
  it('respects turning staples off', () => expect(matchRecipe(shak, ['egg', 'tomato', 'onion', 'pepper', 'garlic', 'cumin'], false).missing).toEqual(expect.arrayContaining(['oil', 'salt', 'blackpepper'])))
  it('will not reuse an ingredient the dish already needs', () => { const m = matchRecipe(RECIPE.fattah, ['beef', 'rice', 'bread', 'onion', 'garlic', 'vinegar', 'tomatopaste', 'ghee', 'spices']); expect(m.missing).toContain('tomato') })
  it('sorts best first and filters', () => {
    const all = RECIPES.map(r => matchRecipe(r, ['egg', 'tomato', 'onion', 'garlic', 'pepper', 'cumin', 'parsley', 'flour']))
    const sorted = sortMatches(all, 'match'); expect(sorted[0].score).toBeGreaterThanOrEqual(sorted[1].score); expect(sorted[0].group).toBe('full')
    expect(applyFilters(all, { ...NO_FILTERS, time: 30 }).every(m => m.recipe.prep + m.recipe.cook <= 30)).toBe(true)
    expect(applyFilters(all, { ...NO_FILTERS, meal: 'dessert' }).every(m => m.recipe.meal.includes('dessert'))).toBe(true)
  })
  it('search forgives spelling', () => { expect(normalize('أرز')).toBe(normalize('ارز')); expect(normalize('الطماطم')).toBe('طماطم') })
})

describe('data', () => {
  it('every reference exists and ids are unique', () => {
    expect(new Set(INGREDIENTS.map(i => i.id)).size).toBe(INGREDIENTS.length); expect(new Set(RECIPES.map(r => r.id)).size).toBe(RECIPES.length)
    for (const r of RECIPES) { for (const i of r.ingredients) expect(ING[i.id], `${r.id}/${i.id}`).toBeTruthy(); expect(r.steps.length).toBeGreaterThan(2) }
    for (const [k, v] of Object.entries(SUBS)) { expect(ING[k]).toBeTruthy(); for (const o of v) expect(ING[o.id], k).toBeTruthy() }
    for (const c of CATEGORIES) expect(INGREDIENTS.some(i => i.cat === c.id)).toBe(true); for (const x of STAPLES) expect(ING[x]).toBeTruthy()
  })
  it('every ingredient is used by, or substitutes into, some recipe', () => {
    const used = new Set([...RECIPES.flatMap(r => r.ingredients.map(i => i.id)), ...Object.values(SUBS).flat().map(o => o.id)])
    expect(INGREDIENTS.filter(i => !used.has(i.id)).map(i => i.id)).toEqual([])
  })
  it('every recipe can be reached from its own ingredients', () => { for (const r of RECIPES) expect(matchRecipe(r, r.ingredients.map(i => i.id)).group).toBe('full') })
})

describe('photos', () => {
  it('every dish has its own credited, licensed picture', () => {
    expect(Object.keys(PHOTOS).sort()).toEqual(RECIPES.map(r => r.id).sort())
    for (const p of Object.values(PHOTOS)) { expect(existsSync('public/' + p.src.slice(2)), p.src).toBe(true); expect(p.author && p.page, p.src).toBeTruthy(); expect(p.license).toMatch(/^(CC BY(-SA)? \d|CC0|Public domain|PDM)/i) }
  })
})
