import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'

// Runs supabase/schema.sql in a real Postgres (in memory) with the few pieces Supabase provides around it.
const A = '00000000-0000-0000-0000-00000000000a', B = '00000000-0000-0000-0000-00000000000b'
let db: PGlite
const as = async (role: string, uid: string, sql: string) => {
  await db.exec(`reset role; select set_config('app.uid', '${uid}', false); set role ${role};`)
  try { return (await db.query(sql)).rows as any[] } finally { await db.exec('reset role') }
}
beforeAll(async () => {
  db = new PGlite()
  await db.exec(`create role anon; create role authenticated; create schema auth; create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.uid', true), '')::uuid $$;
    grant usage on schema auth, public to anon, authenticated; insert into auth.users values ('${A}'), ('${B}');`)
  const sql = readFileSync('supabase/schema.sql', 'utf8')
  await db.exec(sql); await db.exec(sql) // safe to run twice
}, 40000)

describe('supabase schema', () => {
  const add = (u: string, stars: number) => `insert into reviews (user_id, recipe_id, rating, body, would_repeat) values ('${u}', 'koshari', ${stars}, 'طعمها حلو', true) on conflict (user_id, recipe_id) do update set rating = excluded.rating returning rating`
  it('lets a cook write and then edit one review per dish', async () => {
    expect(await as('authenticated', A, add(A, 4))).toEqual([{ rating: 4 }]); expect(await as('authenticated', A, add(A, 5))).toEqual([{ rating: 5 }])
    expect(await as('authenticated', A, 'select count(*)::int n from reviews')).toEqual([{ n: 1 }])
  })
  it('refuses writing as someone else, or a rating out of range', async () => { await expect(as('authenticated', B, add(A, 1))).rejects.toThrow(/row-level security/); await expect(as('authenticated', B, add(B, 6))).rejects.toThrow(/check constraint/) })
  it('hides the author but shares the review', async () => {
    expect(await as('authenticated', B, 'select * from reviews')).toEqual([])
    const [r] = await as('anon', '', 'select * from public_reviews'); expect(r.rating).toBe(5); expect(r).not.toHaveProperty('user_id')
    await expect(as('anon', '', 'select * from reviews')).rejects.toThrow(/permission denied/)
  })
  it('keeps kitchens private', async () => {
    await as('authenticated', A, `insert into kitchens (user_id, data) values ('${A}', '{"picked":["tomato"]}')`)
    expect(await as('authenticated', B, 'select * from kitchens')).toEqual([])
  })
})
