import { STAPLES, SUBS } from '../data/ingredients'
import type { Difficulty, MealType, Recipe } from '../data/types'

export type Group = 'full' | 'near' | 'swap' | 'far'
export type Swap = { missing: string; use: string; note: string }
export type Match = {
  recipe: Recipe
  group: Group
  /** required ingredients at hand, exactly as written */
  have: string[]
  total: number
  /** required, not at hand, and nothing at hand replaces them */
  missing: string[]
  /** required, not at hand, but replaceable with something at hand */
  swaps: Swap[]
  score: number
}

export function findSwap(recipe: Recipe, id: string, pantry: Set<string>): Swap | undefined {
  if (recipe.ingredients.find(i => i.id === id)?.noSub) return
  const used = new Set(recipe.ingredients.map(i => i.id))
  // something the dish already needs in its own right cannot stand in for a second ingredient
  const s = SUBS[id]?.find(o => pantry.has(o.id) && (!used.has(o.id) || STAPLES.includes(o.id)))
  return s && { missing: id, use: s.id, note: s.note }
}

export function matchRecipe(recipe: Recipe, picked: Iterable<string>, staples = true): Match {
  const mine = new Set(picked)
  const pantry = new Set(staples ? [...mine, ...STAPLES] : mine)
  const need = recipe.ingredients.filter(i => !i.optional).map(i => i.id)
  const have = need.filter(i => pantry.has(i))
  const lacking = need.filter(i => !pantry.has(i))
  const swaps = lacking.map(i => findSwap(recipe, i, pantry)).filter(s => !!s)
  const covered = new Set(swaps.map(s => s.missing))
  const missing = lacking.filter(i => !covered.has(i))
  // a dish only counts if the cook actually picked something it needs: salt, oil or an optional garnish is not enough
  const relevant = need.some(i => mine.has(i) && !STAPLES.includes(i)) || swaps.some(s => mine.has(s.use) && !STAPLES.includes(s.use))
  const group: Group = !relevant ? 'far'
    : !lacking.length ? 'full'
    : !missing.length ? 'swap'
    : lacking.length <= 2 ? 'near'
    : missing.length <= 2 && swaps.length ? 'swap' : 'far'
  const extras = recipe.ingredients.filter(i => i.optional && pantry.has(i.id)).length
  const score = (have.length + swaps.length * .7) / need.length - missing.length * .02 + extras * .001
  return { recipe, group, have, total: need.length, missing, swaps, score }
}

export type Filters = { time: 0 | 30 | 60 | 61; meal: MealType | ''; difficulty: Difficulty | 0; availability: Group | '' }
export const NO_FILTERS: Filters = { time: 0, meal: '', difficulty: 0, availability: '' }
export type Sort = 'match' | 'fast' | 'easy' | 'name'

export const totalTime = (r: Recipe) => r.prep + r.cook

export function applyFilters(list: Match[], f: Filters) {
  return list.filter(m => {
    const t = totalTime(m.recipe)
    if (f.time === 30 && t > 30) return false
    if (f.time === 60 && t > 60) return false
    if (f.time === 61 && t <= 60) return false
    if (f.meal && !m.recipe.meal.includes(f.meal)) return false
    if (f.difficulty && m.recipe.difficulty !== f.difficulty) return false
    return !f.availability || m.group === f.availability
  })
}

export function sortMatches(list: Match[], s: Sort) {
  const by = {
    match: (a: Match, b: Match) => b.score - a.score || totalTime(a.recipe) - totalTime(b.recipe),
    fast: (a: Match, b: Match) => totalTime(a.recipe) - totalTime(b.recipe) || b.score - a.score,
    easy: (a: Match, b: Match) => a.recipe.difficulty - b.recipe.difficulty || b.score - a.score,
    name: (a: Match, b: Match) => a.recipe.name.localeCompare(b.recipe.name, 'ar'),
  }[s]
  return [...list].sort(by)
}

/** Forgiving Arabic search: ignores diacritics, hamza shapes, ta marbuta and the definite article. */
export const normalize = (s: string) => s.replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').trim().split(/\s+/).map(w => (w.length > 4 ? w.replace(/^ال/, '') : w)).join(' ')
