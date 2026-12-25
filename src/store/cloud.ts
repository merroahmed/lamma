import type { SupabaseClient } from '@supabase/supabase-js'
import { actions, getState, replaceState, subscribe, type State } from './store'

/**
 * Optional Supabase sync. With no keys in the environment nothing here runs and everything stays on the device.
 * With keys: each visitor gets an anonymous account, their kitchen (favourites, list, progress...) follows it,
 * and reviews are written to the shared `reviews` table. See supabase/schema.sql.
 */
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
export const cloudEnabled = !!(url && key)

let client: Promise<{ db: SupabaseClient; user: string }> | null = null
function connect() {
  client ??= (async () => {
    const { createClient } = await import('@supabase/supabase-js')
    const db = createClient(url!, key!)
    let { data: { session } } = await db.auth.getSession()
    if (!session) { const r = await db.auth.signInAnonymously(); if (r.error) throw r.error; session = r.data.session }
    return { db, user: session!.user.id }
  })()
  client.catch(() => { client = null }) // offline: try again next time
  return client
}

const portable = ({ reviews: _, ...rest }: State) => rest

async function pushReviews() {
  const waiting = Object.values(getState().reviews).filter(r => !r.synced)
  if (!waiting.length) return
  const { db, user } = await connect()
  for (const r of waiting) {
    const { error } = await db.from('reviews').upsert({ user_id: user, recipe_id: r.recipe, rating: r.rating, body: r.text || null, would_repeat: r.again, updated_at: r.at }, { onConflict: 'user_id,recipe_id' })
    if (error) throw error
    if (getState().reviews[r.recipe]?.at === r.at) actions.markSynced(r.recipe)
  }
}

export async function startCloud() {
  if (!cloudEnabled) return
  try {
    const { db, user } = await connect()
    const { data } = await db.from('kitchens').select('data').eq('user_id', user).maybeSingle()
    const remote = data?.data as Partial<State> | undefined
    if (remote && (remote.updatedAt ?? 0) > getState().updatedAt) replaceState({ ...getState(), ...remote })
  } catch (e) { console.warn('LAMMA: cloud unavailable, working on this device', e) }
  let timer = 0
  const sync = async () => {
    try {
      await pushReviews()
      const { db, user } = await connect()
      await db.from('kitchens').upsert({ user_id: user, data: portable(getState()), updated_at: new Date().toISOString() })
    } catch (e) { console.warn('LAMMA: will sync later', e) }
  }
  subscribe(() => { clearTimeout(timer); timer = window.setTimeout(sync, 1200) })
  window.addEventListener('online', sync)
  sync()
}

export type Community = { count: number; average: number; latest: { rating: number; body: string | null; would_repeat: boolean; created_at: string }[] }
/** Real reviews from other cooks, or null when there is no shared database (or nobody has written yet). */
export async function community(recipe: string): Promise<Community | null> {
  if (!cloudEnabled) return null
  try {
    const { db } = await connect()
    const { data, error } = await db.from('public_reviews').select('rating, body, would_repeat, created_at').eq('recipe_id', recipe).order('created_at', { ascending: false }).limit(200)
    if (error || !data?.length) return null
    return { count: data.length, average: data.reduce((a, r) => a + r.rating, 0) / data.length, latest: data.filter(r => r.body).slice(0, 5) }
  } catch { return null }
}
