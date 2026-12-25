import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { RECIPE, RECIPES } from '../data/recipes'
import { PHOTOS } from '../data/photos'
import { DIFFICULTY, MEALS } from '../data/types'
import { applyFilters, matchRecipe, NO_FILTERS, sortMatches, type Filters, type Group, type Sort } from '../lib/match'
import { minutes, num, people, plural } from '../lib/quantity'
import { useStore } from '../store/store'
import { Pantry } from '../components/Pantry'
import { RecipeCard } from '../components/RecipeCard'
import { toDiscover } from '../components/Shell'
import { Icon } from '../components/Icon'

const GROUPS: { id: Group; title: string; note: string }[] = [
  { id: 'full', title: 'كل حاجة عندك', note: 'ابدئي على طول، مش ناقصك حاجة.' },
  { id: 'near', title: 'ناقصك حاجة أو اتنين', note: 'مشوار صغير للبقال وتبقى جاهزة.' },
  { id: 'swap', title: 'تتعمل ببدايل من عندك', note: 'المكون الناقص له بديل معقول في اللي اخترتيه.' },
]
// survives a visit to a recipe and back
let kept: { f: Filters; sort: Sort; more: boolean } = { f: NO_FILTERS, sort: 'match', more: false }

export function Home() {
  const loc = useLocation(), results = useRef<HTMLDivElement>(null)
  useEffect(() => { document.title = 'لَمّة | من اللي في التلاجة... نعمل لَمّة' }, [])
  useEffect(() => { if (loc.state?.discover) requestAnimationFrame(() => toDiscover(false)) }, [loc.state])
  const recent = useStore(s => s.recent)
  // after the pantry has folded away, otherwise small screens land halfway down the list
  const showResults = () => setTimeout(() => {
    const el = results.current
    if (el && (innerWidth < 1024 || el.getBoundingClientRect().top < 0)) el.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
  }, 60)
  return (
    <>
      <Hero />
      <section id="discover" aria-labelledby="discover-title" className="wrap pt-10">
        {/* the pantry comes before the results for keyboards and screen readers, and sits physically on the left on wide screens */}
        <div className="grid items-start lg:grid-cols-[minmax(0,1fr)_21rem] lg:grid-rows-[auto_1fr] lg:gap-x-12">
          <div className="pb-6 lg:col-start-1 lg:row-start-1 lg:pb-8">
            <h2 id="discover-title" className="display text-[clamp(2.2rem,5vw,3.75rem)]">إيه اللي عندك في التلاجة؟</h2>
            <p className="mt-2 max-w-xl text-lg text-ink-soft">اختاري المكونات، ودوسي RUN، وهتطلعلك الأكلات اللي تتعمل بيها.</p>
          </div>
          <div className="contents lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:block lg:self-stretch"><Pantry onRun={showResults} /></div>
          <div ref={results} className="min-w-0 scroll-mt-24 pt-6 lg:col-start-1 lg:row-start-2 lg:scroll-mt-4 lg:pt-0"><Results /></div>
        </div>
      </section>
      <Today />
      {recent.length > 0 && (
        <section aria-labelledby="recent" className="wrap pt-24">
          <h2 id="recent" className="display reveal text-4xl">شوفتيهم قريب</h2>
          <ul className="mt-6 flex snap-x gap-5 overflow-x-auto pb-4">
            {recent.map(id => RECIPE[id] && <li key={id} className="w-64 shrink-0 snap-start"><RecipeCard recipe={RECIPE[id]} /></li>)}
          </ul>
        </section>
      )}
    </>
  )
}

/** The inside of the fridge: where the film's camera comes to rest. */
function Hero() {
  const food = 'pointer-events-none w-full select-none'
  return (
    <section aria-labelledby="hero" className="relative flex min-h-[calc(100svh-var(--header)-4rem)] flex-col overflow-hidden md:min-h-[calc(100svh-var(--header))]">
      <div className="wrap settle flex grow flex-col items-center justify-center pt-10 pb-6 text-center">
        <h1 id="hero" className="display">
          <span className="block text-[clamp(2.95rem,8.2vw,7rem)] leading-[1.02]">مش عارفين هتتغدوا <span className="text-tomato">إيه النهارده؟</span></span>
          <span className="mt-5 block text-[clamp(1.5rem,3.2vw,2.6rem)] leading-tight text-ink-soft">تعالوا نشوف في إيه في التلاجة ونختار!</span>
        </h1>
        <button type="button" onClick={() => toDiscover()} className="btn btn-main mt-8 min-h-14 px-9 text-xl">يلا نختار الأكلة</button>
      </div>
      <div aria-hidden="true" dir="ltr" className="relative mx-auto grid w-full max-w-[110rem] grid-cols-2 items-end md:grid-cols-4">
        <img src="./film/shelf-1l.webp" alt="" width={1000} height={700} className={`${food} in-l -mb-[3.5%]`} />
        <img src="./film/shelf-2l.webp" alt="" width={1000} height={700} className={`${food} in-l -mb-[3.5%] hidden md:block`} />
        <img src="./film/shelf-2r.webp" alt="" width={1000} height={700} className={`${food} in-r -mb-[3.5%] hidden md:block`} />
        <img src="./film/shelf-1r.webp" alt="" width={1000} height={700} className={`${food} in-r -mb-[3.5%]`} />
      </div>
      <div className="glass-edge" />
    </section>
  )
}

function Results() {
  const ran = useStore(s => s.ran)
  const [f, setF] = useState(kept.f), [sort, setSort] = useState(kept.sort), [more, setMore] = useState(kept.more)
  useEffect(() => { kept = { f, sort, more } }, [f, sort, more])
  const filters = ran ? f : { ...f, availability: '' as const }
  const all = useMemo(() => RECIPES.map(r => matchRecipe(r, ran?.picked ?? [], ran?.staples ?? true)), [ran])
  const list = useMemo(() => sortMatches(applyFilters(all, filters), !ran && sort === 'match' ? 'fast' : sort), [all, filters.time, filters.meal, filters.difficulty, filters.availability, sort, ran])
  const good = list.filter(m => m.group !== 'far'), far = list.filter(m => m.group === 'far')
  const active = Object.values(filters).filter(Boolean).length, filtered = active > 0
  const [tools, setTools] = useState(false)
  const possible = all.filter(m => m.group !== 'far').length
  const grid = 'grid gap-x-7 gap-y-10 sm:grid-cols-2 xl:grid-cols-3'
  const select = 'h-11 min-w-0 rounded-[4px] border-[1.5px] border-line bg-white px-3 text-[.95rem] font-medium hover:border-ink'
  const label = 'flex flex-col gap-1 text-sm text-ink-soft'
  const reset = <button type="button" onClick={() => setF(NO_FILTERS)} className="btn btn-line">شيلي الفلاتر</button>
  const word = (n: number) => plural(n, 'أكلة واحدة', 'أكلتين', 'أكلات', 'أكلة')

  return (
    <div>
      <button type="button" aria-expanded={tools} aria-controls="filters" onClick={() => setTools(!tools)} className="flex min-h-11 w-full items-center justify-between border-b border-line font-bold sm:hidden">
        فلترة وترتيب{active > 0 && ` (${num(active)})`}<Icon name="down" className={`transition-transform ${tools ? 'rotate-180' : ''}`} />
      </button>
      <div id="filters" className={`${tools ? 'grid' : 'hidden'} grid-cols-2 gap-3 border-b border-line py-5 sm:flex sm:flex-wrap sm:items-end sm:pt-0`}>
        <label className={label}>الوقت كله
          <select className={select} value={f.time} onChange={e => setF({ ...f, time: +e.target.value as Filters['time'] })}><option value={0}>أي وقت</option><option value={30}>لحد نص ساعة</option><option value={60}>لحد ساعة</option><option value={61}>أكتر من ساعة</option></select></label>
        <label className={label}>نوع الوجبة
          <select className={select} value={f.meal} onChange={e => setF({ ...f, meal: e.target.value as Filters['meal'] })}><option value="">كله</option>{Object.entries(MEALS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label className={label}>الصعوبة
          <select className={select} value={f.difficulty} onChange={e => setF({ ...f, difficulty: +e.target.value as Filters['difficulty'] })}><option value={0}>أي مستوى</option>{Object.entries(DIFFICULTY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        {ran && <label className={label}>المكونات
          <select className={select} value={f.availability} onChange={e => setF({ ...f, availability: e.target.value as Filters['availability'] })}><option value="">كل النتايج</option>{GROUPS.map(g => <option key={g.id} value={g.id}>{g.title}</option>)}</select></label>}
        <label className={`${label} sm:mr-auto`}>الترتيب
          <select className={select} value={sort} onChange={e => setSort(e.target.value as Sort)}><option value="match">{ran ? 'الأقرب لمكوناتك' : 'المقترح'}</option><option value="fast">الأسرع</option><option value="easy">الأسهل</option><option value="name">الاسم</option></select></label>
      </div>

      <p role="status" className="mt-5 font-medium">
        {ran ? (good.length ? `${word(good.length)} من ${plural(ran.picked.length, 'مكون واحد', 'مكونين', 'مكونات', 'مكون')}` : '') : `${word(list.length)} في كتاب لَمّة`}
      </p>

      {!ran ? (
        list.length ? (
          <>
            <div className={`mt-6 ${grid}`}>{(more ? list : list.slice(0, 9)).map((m, i) => <RecipeCard key={m.recipe.id} recipe={m.recipe} i={i} />)}</div>
            {!more && list.length > 9 && <div className="mt-10 text-center"><button type="button" onClick={() => setMore(true)} className="btn btn-line">اعرضي باقي الأكلات ({num(list.length - 9)})</button></div>}
          </>
        ) : <Empty title="مفيش أكلة بالمواصفات دي" text="خففي فلتر من اللي فوق وجربي تاني.">{reset}</Empty>
      ) : good.length ? (
        GROUPS.map(g => { const items = good.filter(m => m.group === g.id); return items.length > 0 && (
          <section key={g.id} aria-labelledby={'g-' + g.id} className="mt-8 mb-14 first-of-type:mt-4">
            <div className="mb-5 flex flex-wrap items-baseline gap-x-4"><h3 id={'g-' + g.id} className="display text-3xl">{g.title} <span className="text-tomato">({num(items.length)})</span></h3><p className="text-ink-soft">{g.note}</p></div>
            <div className={grid}>{items.map((m, i) => <RecipeCard key={m.recipe.id} recipe={m.recipe} match={m} i={i} h="h3" />)}</div>
          </section>) })
      ) : filtered && possible ? (
        <Empty title="الفلاتر خبّت النتايج" text={`عندك ${word(possible)} ماشية مع مكوناتك، بس مش مع الفلاتر دي.`}>{reset}</Empty>
      ) : (
        <Empty title="لسه مش كفاية لأكلة كاملة" text="زودي كام مكون من الأساسيات زي البصل والتوم والطماطم، ودوسي RUN تاني." />
      )}
      {ran && far.length > 0 && !filters.availability && (
        <details className="group mt-6 border-t border-line pt-4">
          <summary className="flex min-h-11 list-none items-center gap-2 font-medium [&::-webkit-details-marker]:hidden"><Icon name="down" className="transition-transform group-open:rotate-180" />{word(far.length)} محتاجة مكونات أكتر</summary>
          <ul className="mt-3 grid gap-x-8 sm:grid-cols-2">{far.map(m => <li key={m.recipe.id} className="border-b border-line"><Link viewTransition to={`/recipe/${m.recipe.id}`} className="flex min-h-12 items-center justify-between gap-4 hover:text-tomato"><span className="font-medium">{m.recipe.name}</span><span className="text-sm text-ink-soft">ناقصها {num(m.missing.length)}</span></Link></li>)}</ul>
        </details>
      )}
    </div>
  )
}

export const Empty = ({ title, text, children }: { title: string; text: string; children?: React.ReactNode }) => (
  <div className="mt-10">
    <div className="flex h-32 items-end justify-center gap-3 overflow-hidden" aria-hidden="true"><img src="./film/shelf-0l.webp" alt="" className="-mb-2 h-32" loading="lazy" /></div>
    <div className="glass-edge" />
    <div className="py-8 text-center"><h3 className="display text-3xl">{title}</h3><p className="mx-auto mt-2 mb-6 max-w-md text-ink-soft">{text}</p>{children}</div>
  </div>
)

/** One dish a day, picked by the calendar: a full-width page out of the magazine. */
function Today() {
  const lunch = RECIPES.filter(r => r.meal.includes('lunch')), r = lunch[Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5) % lunch.length], p = PHOTOS[r.id]
  return (
    <section aria-labelledby="today" className="wrap pt-24">
      <div className="reveal grid bg-shelf md:grid-cols-[1fr_1.4fr]">
        <div className="flex flex-col items-start justify-center p-8 md:p-12">
          <p className="font-bold text-tomato">غدا النهارده</p>
          <h2 id="today" className="display mt-1 text-[clamp(2.5rem,5vw,4.25rem)]">{r.name}</h2>
          <p className="mt-3 text-lg text-ink-soft">{r.blurb}</p>
          <p className="mt-3 text-sm">{minutes(r.prep + r.cook)}، لـ{people(r.serves)}</p>
          <Link to={`/recipe/${r.id}`} viewTransition className="btn btn-line mt-7">افتحي الوصفة</Link>
        </div>
        <div className="aspect-[4/3] overflow-hidden md:aspect-auto md:min-h-[26rem]"><img src={p.src} alt={r.name} loading="lazy" className="size-full object-cover" style={{ objectPosition: p.focus }} /></div>
      </div>
    </section>
  )
}
