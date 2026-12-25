import { useEffect, useMemo, useRef, useState } from 'react'
import { useParams } from 'react-router'
import { ING, STAPLES, SUBS } from '../data/ingredients'
import { PHOTOS } from '../data/photos'
import { RECIPE } from '../data/recipes'
import { DIFFICULTY } from '../data/types'
import { findSwap } from '../lib/match'
import { minutes, num, people, plural, scale } from '../lib/quantity'
import { actions, useStore } from '../store/store'
import { FavoriteButton } from '../components/RecipeCard'
import { OthersSaid, ReviewForm } from '../components/Review'
import { Icon } from '../components/Icon'
import { NotFound } from './NotFound'

const NO_STEPS: number[] = []

export function RecipePage() {
  const { id = '' } = useParams()
  return Object.hasOwn(RECIPE, id) ? <Recipe key={id} id={id} /> : <NotFound />
}

function Recipe({ id }: { id: string }) {
  const r = RECIPE[id], p = PHOTOS[id]
  const n = useStore(s => s.servings[id]) ?? r.serves
  const picked = useStore(s => s.picked), staples = useStore(s => s.staples)
  const doneRaw = useStore(s => s.steps[id]) ?? NO_STEPS
  const shopping = useStore(s => s.shopping)
  const done = doneRaw.filter(i => i < r.steps.length), finished = done.length === r.steps.length
  const pantry = useMemo(() => new Set(staples ? [...picked, ...STAPLES] : picked), [picked, staples])
  const knows = picked.length > 0
  useEffect(() => { actions.visit(id); document.title = `${r.name} | لَمّة` }, [id, r.name])

  const lines = r.ingredients.map(i => ({ ...i, amount: scale(i, r.serves, n), have: pantry.has(i.id), swap: pantry.has(i.id) ? undefined : findSwap(r, i.id, pantry) }))
  const main = lines.filter(l => !l.optional), extra = lines.filter(l => l.optional)
  const toBuy = main.filter(l => !l.have && !l.swap && !(staples && STAPLES.includes(l.id))).map(l => l.id)
  const listed = toBuy.length > 0 && toBuy.every(k => shopping.some(i => i.key === k && !i.done && i.from.some(f => f.recipe === id && f.servings === n)))
  const set = (v: number) => actions.setServings(id, Math.min(20, Math.max(1, v)))

  // the cheer belongs to the moment of finishing, so it moves into view then, not on every visit
  const end = useRef<HTMLDivElement>(null), was = useRef(finished)
  useEffect(() => { if (finished && !was.current) end.current?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' }); was.current = finished }, [finished])

  const line = (l: (typeof lines)[number]) => (
    <li key={l.id} className="border-b border-line py-3">
      <div className="flex items-baseline justify-between gap-4">
        <span><span className="font-bold">{ING[l.id].name}</span>{l.prep && <span className="text-ink-soft"> {l.prep}</span>}</span>
        <span className="shrink-0 text-left font-medium tabular-nums" data-qty={l.id}>{l.amount.approx && <span className="text-sm font-normal text-ink-soft">حوالي </span>}{l.amount.text}</span>
      </div>
      {knows && (l.have ? <p className="flex items-center gap-1 text-sm text-ink-soft"><Icon name="check" size={16} className="text-tomato" />عندك</p>
        : l.swap ? <p className="text-sm text-ink-soft"><strong className="text-ink">ينفع بداله {ING[l.swap.use].name} من عندك:</strong> {l.swap.note}</p>
        : <p className="text-sm font-medium text-tomato-deep">{l.optional ? 'مش عندك، ومش لازم' : 'ناقصك'}</p>)}
      {!l.have && !l.swap && !l.noSub && <Alternatives id={l.id} />}
    </li>
  )

  return (
    <article>
      <div className="grid lg:grid-cols-[1fr_1.15fr]">
        <div className="order-2 flex flex-col justify-center px-[clamp(1rem,4vw,3rem)] py-10 lg:order-1 lg:py-16 xl:pr-[max(3rem,calc((100vw-84rem)/2+3rem))]">
          <h1 className="display text-[clamp(3rem,7vw,6rem)]">{r.name}</h1>
          <p className="mt-4 max-w-lg text-xl text-ink-soft">{r.blurb}</p>
          <dl className="mt-8 grid max-w-lg grid-cols-3 border-y border-line">
            {[['تحضير', minutes(r.prep)], ['طبخ', minutes(r.cook)], ['الصعوبة', DIFFICULTY[r.difficulty]]].map(([k, v]) => <div key={k} className="border-line py-4 not-first:border-r not-first:pr-4"><dt className="text-sm text-ink-soft">{k}</dt><dd className="text-lg leading-snug font-bold">{v}</dd></div>)}
          </dl>
          {r.rest && <p className="mt-3 text-ink-soft">وزودي عليهم {minutes(r.rest.min)}: {r.rest.what}.</p>}
          <div className="mt-7"><FavoriteButton recipe={r} big /></div>
        </div>
        <div className="order-1 aspect-[4/3] overflow-hidden bg-shelf lg:order-2 lg:aspect-auto lg:min-h-[34rem]"><img src={p.src} alt={r.name} width={1400} height={1050} className="size-full object-cover" style={{ objectPosition: p.focus, viewTransitionName: 'dish' }} /></div>
      </div>
      <div className="glass-edge" />

      <div className="wrap grid items-start gap-14 pt-14 lg:grid-cols-[1.4fr_1fr] lg:gap-20">
        <section aria-labelledby="ingredients" className="lg:sticky lg:top-24 lg:order-2 lg:max-h-[calc(100dvh-7rem)] lg:overflow-y-auto lg:pl-3">
          <h2 id="ingredients" className="display text-4xl">المكونات</h2>
          <div className="mt-4 flex flex-wrap items-center gap-4 bg-shelf p-4" role="group" aria-label="عدد الأفراد">
            <span className="font-bold">هتعمليها لكام؟</span>
            <div className="flex items-center">
              <button type="button" aria-label="قللي فرد" disabled={n <= 1} onClick={() => set(n - 1)} className="grid size-12 place-items-center bg-white hover:text-tomato disabled:opacity-35"><Icon name="minus" /></button>
              <output aria-live="polite" className="grid h-12 min-w-24 place-items-center border-x border-line bg-white px-3 font-bold">{people(n)}</output>
              <button type="button" aria-label="زودي فرد" disabled={n >= 20} onClick={() => set(n + 1)} className="grid size-12 place-items-center bg-white hover:text-tomato disabled:opacity-35"><Icon name="plus" /></button>
            </div>
            <div className="flex gap-1.5">{[1, 2, 3, 4, 6, 8].map(k => <button key={k} type="button" aria-label={people(k)} aria-pressed={n === k} onClick={() => set(k)} className={`grid size-10 place-items-center font-bold ${n === k ? 'bg-tomato text-white' : 'bg-white hover:text-tomato'}`}>{num(k)}</button>)}</div>
          </div>
          <ul className="mt-3">{main.map(line)}</ul>
          {extra.length > 0 && <><h3 className="mt-7 font-bold text-ink-soft">لو حابة، مش لازم</h3><ul>{extra.map(line)}</ul></>}
          {lines.some(l => l.amount.approx) && <p className="mt-3 text-sm text-ink-soft">«حوالي» معناها إننا قربنا الرقم لأقرب كمية تتقاس في المطبخ.</p>}
          {n > r.serves * 1.5 && r.cook > 0 && <p className="mt-2 text-sm text-ink-soft">الكمية أكبر من الأصلية، فخلي بالك إن وقت الطبخ ممكن يطول.</p>}
          <div className="mt-6" aria-live="polite">
            {!toBuy.length ? <p className="font-bold">كل المكونات الأساسية عندك.</p>
              : listed ? <p className="flex items-center gap-2 font-bold"><Icon name="check" className="text-tomato" />اتضافت لقائمة المشتريات</p>
              : <button type="button" onClick={() => actions.addToShopping(toBuy, id, n)} className="btn btn-main w-full">{knows ? `ضيفي الناقص للمشتريات (${num(toBuy.length)})` : 'ضيفي المكونات للمشتريات'}</button>}
          </div>
        </section>

        <section aria-labelledby="steps" className="lg:order-1">
          <h2 id="steps" className="display text-4xl">الطريقة</h2>
          <div className="sticky top-(--header) z-10 mt-4 bg-white py-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p aria-live="polite" className="font-bold">خلصتي {num(done.length)} من {num(r.steps.length)} خطوات</p>
              <div className="flex items-center gap-5"><KeepAwake />{done.length > 0 && <button type="button" onClick={() => actions.resetSteps(id)} className="min-h-11 text-sm font-medium underline underline-offset-4 hover:text-tomato">ابدئي من الأول</button>}</div>
            </div>
            <div role="progressbar" aria-label="تقدمك في الوصفة" aria-valuemin={0} aria-valuemax={r.steps.length} aria-valuenow={done.length} className="mt-2 h-2 overflow-hidden bg-line"><div className="h-full origin-right bg-tomato transition-transform duration-500 ease-settle" style={{ transform: `scaleX(${done.length / r.steps.length})` }} /></div>
          </div>
          <ol className="mt-3">
            {r.steps.map((s, i) => { const on = done.includes(i); return (
              <li key={i} className="border-b border-line">
                <label className={`flex min-h-20 items-start gap-5 py-5 transition-colors has-focus-visible:outline-3 has-focus-visible:outline-orange ${on ? 'text-ink-soft' : 'hover:bg-shelf'}`}>
                  <input type="checkbox" checked={on} onChange={() => actions.toggleStep(id, i)} className="sr-only" />
                  <span aria-hidden="true" className={`display grid size-12 shrink-0 place-items-center border-2 pt-1 text-2xl transition-colors ${on ? 'border-tomato bg-tomato text-white' : 'border-ink'}`}>{on ? <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="-mt-1"><path className="draw" d="M5 12.5l4.6 4.5L19 7.5" /></svg> : num(i + 1)}</span>
                  <span className={`pt-1.5 text-xl leading-relaxed ${on ? 'line-through decoration-line decoration-2' : ''}`}>{s}</span>
                </label>
              </li>) })}
          </ol>
          {r.tip && <p className="mt-7 border-r-4 border-orange pr-5 text-lg"><strong>من خبرة المطبخ:</strong> {r.tip}</p>}
          <div ref={end} className="mt-10">
            {finished && <><div role="status" className="rise bg-tomato p-8 text-white sm:p-10"><p className="display text-4xl leading-tight sm:text-5xl">بالهنا والشفا! عملتي الأكلة بنجاح.</p><p className="mt-2 text-lg">{plural(r.steps.length, 'خطوة', 'خطوتين', 'خطوات', 'خطوة')}، والأكل جاهز لـ{people(n)}.</p></div><ReviewForm recipe={r} /></>}
          </div>
          <OthersSaid recipe={r} />
        </section>
      </div>
    </article>
  )
}

function Alternatives({ id }: { id: string }) {
  const s = SUBS[id]
  if (!s) return null
  return <details className="text-sm"><summary className="inline-flex min-h-8 items-center text-ink-soft underline underline-offset-4 hover:text-ink">بدايل</summary><ul className="pb-1">{s.map(o => <li key={o.id}><strong>{ING[o.id].name}:</strong> {o.note}</li>)}</ul></details>
}

function KeepAwake() {
  const [on, setOn] = useState(false), lock = useRef<WakeLockSentinel | null>(null)
  useEffect(() => {
    if (!on) return
    const take = () => { if (document.visibilityState === 'visible') navigator.wakeLock.request('screen').then(l => { lock.current = l }).catch(() => setOn(false)) }
    take(); document.addEventListener('visibilitychange', take)
    return () => { document.removeEventListener('visibilitychange', take); lock.current?.release(); lock.current = null }
  }, [on])
  if (!('wakeLock' in navigator)) return null
  return <label className="flex min-h-11 items-center gap-2 text-sm font-medium"><input type="checkbox" checked={on} onChange={e => setOn(e.target.checked)} className="size-5 accent-tomato" />سيبي الشاشة منورة</label>
}
