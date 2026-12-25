import { useSyncExternalStore } from 'react'

export type ShoppingItem = { key: string; /** set for hand-written items */ label?: string; done: boolean; from: { recipe: string; servings: number }[] }
export type Review = { recipe: string; rating: number; text: string; again: boolean; at: string; synced: boolean }
export type State = {
  picked: string[]
  staples: boolean
  /** the ingredients RUN was last pressed with; null before the first run */
  ran: { picked: string[]; staples: boolean } | null
  favorites: string[]
  shopping: ShoppingItem[]
  recent: string[]
  steps: Record<string, number[]>
  servings: Record<string, number>
  reviews: Record<string, Review>
  updatedAt: number
}

const KEY = 'lamma:v1'
export const EMPTY: State = { picked: [], staples: true, ran: null, favorites: [], shopping: [], recent: [], steps: {}, servings: {}, reviews: {}, updatedAt: 0 }

function read(): State {
  try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); return s && typeof s === 'object' ? { ...EMPTY, ...s } : EMPTY } catch { return EMPTY }
}
let state = read()
const listeners = new Set<() => void>()
const tell = () => listeners.forEach(l => l())

export const getState = () => state
export const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l) } }
export function replaceState(next: State) {
  state = next
  try { localStorage.setItem(KEY, JSON.stringify(state)) } catch { /* private mode or full: keep working in memory */ }
  tell()
}
const set = (patch: Partial<State>) => replaceState({ ...state, ...patch, updatedAt: Date.now() })
// keep two open tabs in agreement
if (typeof window !== 'undefined') window.addEventListener('storage', e => { if (e.key === KEY) { state = read(); tell() } })

export const useStore = <T,>(pick: (s: State) => T) => useSyncExternalStore(subscribe, () => pick(state))

const toggle = (list: string[], id: string) => (list.includes(id) ? list.filter(x => x !== id) : [...list, id])

export const actions = {
  togglePick: (id: string) => set({ picked: toggle(state.picked, id) }),
  clearPicks: () => set({ picked: [], ran: null }),
  setStaples: (staples: boolean) => set({ staples }),
  run: () => set({ ran: { picked: [...state.picked], staples: state.staples } }),
  toggleFavorite: (id: string) => set({ favorites: toggle(state.favorites, id) }),
  visit: (id: string) => { if (state.recent[0] !== id) set({ recent: [id, ...state.recent.filter(x => x !== id)].slice(0, 8) }) },
  setServings: (id: string, n: number) => set({ servings: { ...state.servings, [id]: n } }),
  toggleStep: (id: string, i: number) => {
    const now = state.steps[id] ?? []
    set({ steps: { ...state.steps, [id]: now.includes(i) ? now.filter(x => x !== i) : [...now, i] } })
  },
  resetSteps: (id: string) => { const { [id]: _, ...rest } = state.steps; set({ steps: rest }) },
  addToShopping: (ids: string[], recipe: string, servings: number) => {
    const list = state.shopping.map(i => ({ ...i }))
    for (const key of ids) {
      const it = list.find(i => i.key === key)
      if (it) { it.done = false; it.from = [...it.from.filter(f => f.recipe !== recipe), { recipe, servings }] }
      else list.push({ key, done: false, from: [{ recipe, servings }] })
    }
    set({ shopping: list })
  },
  addCustom: (label: string) => {
    const l = label.trim(); if (!l || state.shopping.some(i => i.label === l)) return
    set({ shopping: [...state.shopping, { key: 'own:' + l, label: l, done: false, from: [] }] })
  },
  toggleBought: (key: string) => set({ shopping: state.shopping.map(i => (i.key === key ? { ...i, done: !i.done } : i)) }),
  removeItem: (key: string) => set({ shopping: state.shopping.filter(i => i.key !== key) }),
  clearBought: () => set({ shopping: state.shopping.filter(i => !i.done) }),
  /** bought things are now in the kitchen */
  stockBought: () => {
    const got = state.shopping.filter(i => i.done && !i.label).map(i => i.key)
    set({ picked: [...new Set([...state.picked, ...got])], shopping: state.shopping.filter(i => !i.done) })
  },
  saveReview: (r: Omit<Review, 'at' | 'synced'>) => set({ reviews: { ...state.reviews, [r.recipe]: { ...r, at: new Date().toISOString(), synced: false } } }),
  markSynced: (recipe: string) => { const r = state.reviews[recipe]; if (r) set({ reviews: { ...state.reviews, [recipe]: { ...r, synced: true } } }) },
}
