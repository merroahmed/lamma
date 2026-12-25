import { useMemo, useState } from 'react'
import { CATEGORIES, ING, INGREDIENTS } from '../data/ingredients'
import { normalize } from '../lib/match'
import { num } from '../lib/quantity'
import { actions, useStore } from '../store/store'
import { Icon } from './Icon'

/** The ingredient shelf: a sticky column on wide screens, a fold-out bar on small ones. */
export function Pantry({ onRun }: { onRun: () => void }) {
  const picked = useStore(s => s.picked), staples = useStore(s => s.staples), ran = useStore(s => s.ran)
  const [q, setQ] = useState(''), [open, setOpen] = useState(false), [nudge, setNudge] = useState(false)
  const shown = useMemo(() => {
    const n = normalize(q)
    return CATEGORIES.map(c => ({ ...c, items: INGREDIENTS.filter(i => i.cat === c.id && (!n || [i.name, ...(i.aka ?? [])].some(x => normalize(x).includes(n)))) })).filter(c => c.items.length)
  }, [q])
  const stale = !!ran && (ran.staples !== staples || ran.picked.length !== picked.length || ran.picked.some(p => !picked.includes(p)))
  const run = () => { if (!picked.length) { setNudge(true); setOpen(true); return } setNudge(false); setOpen(false); actions.run(); onRun() }
  const pick = (id: string) => { setNudge(false); actions.togglePick(id) }

  const runButton = (cls = '') => (
    <button type="button" onClick={run} className={`btn btn-main ${cls}`}>
      <span lang="en" dir="ltr" className="display pt-1 text-2xl tracking-wide">RUN</span>
      <span className="text-sm font-medium">{stale ? 'حدّثي النتايج' : 'طلّعي الأكلات'}</span>
    </button>
  )

  return (
    <section aria-label="مكوناتك" className="sticky top-(--header) z-20 -mx-[clamp(1rem,4vw,3rem)] self-start border-b border-line bg-white lg:top-[calc(var(--header)+1.5rem)] lg:mx-0 lg:border-0">
      {/* small screens: summary bar */}
      <div className="flex items-stretch gap-3 px-[clamp(1rem,4vw,3rem)] py-3 lg:hidden">
        <button type="button" aria-expanded={open} aria-controls="pantry" onClick={() => setOpen(!open)} className="flex min-h-12 grow items-center justify-between gap-2 rounded-[4px] border-[1.5px] border-ink px-4 font-bold">
          <span>{picked.length ? `مكوناتك (${num(picked.length)})` : 'اختاري مكوناتك'}</span><Icon name="down" className={`transition-transform duration-300 ${open ? 'rotate-180' : ''}`} />
        </button>
        {runButton('px-4')}
      </div>
      <div id="pantry" className={`${open ? 'flex' : 'hidden'} max-h-[calc(100dvh-var(--header)-9.5rem)] flex-col bg-shelf lg:flex lg:max-h-[calc(100dvh-var(--header)-4rem)]`}>
        <div className="px-5 pt-5">
          <div className="flex items-baseline justify-between">
            <h3 className="display text-2xl">مكوناتك</h3>
            {picked.length > 0 && <button type="button" onClick={actions.clearPicks} className="min-h-8 text-sm text-ink-soft underline underline-offset-4 hover:text-tomato">امسحي الكل</button>}
          </div>
          {picked.length > 0 ? (
            <ul className="mt-2 flex max-h-28 flex-wrap gap-1.5 overflow-y-auto py-1" aria-label="المكونات المختارة">
              {picked.map(id => ING[id] && <li key={id} className="pop"><button type="button" onClick={() => pick(id)} aria-label={`شيلي ${ING[id].name}`} className="flex min-h-9 items-center gap-1 rounded-[3px] bg-ink pr-3 pl-1.5 text-sm font-medium text-white hover:bg-tomato">{ING[id].name}<Icon name="close" size={16} /></button></li>)}
            </ul>
          ) : <p className={`mt-1 text-sm ${nudge ? 'font-bold text-tomato-deep' : 'text-ink-soft'}`} role={nudge ? 'alert' : undefined}>{nudge ? 'اختاري مكون واحد على الأقل، وبعدين RUN.' : 'دوسي على كل حاجة عندك في البيت.'}</p>}
          <div className="relative mt-3">
            <Icon name="search" size={20} className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-ink-soft" />
            <input type="search" value={q} onChange={e => setQ(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && q && shown[0]) { pick(shown[0].items[0].id); setQ('') } }} aria-label="دوّري على مكون" placeholder="دوّري على مكون" className="h-12 w-full rounded-[4px] border-[1.5px] border-line bg-white pr-10 pl-3 placeholder:text-ink-soft focus:border-ink" />
          </div>
        </div>
        <div className="mt-3 grow overflow-y-auto overscroll-contain px-5 pb-4" tabIndex={-1}>
          {shown.map(c => (
            <fieldset key={c.id} className="mt-3">
              <legend className="mb-1.5 text-sm font-bold text-ink-soft">{c.name}</legend>
              <div className="flex flex-wrap gap-1.5">
                {c.items.map(i => { const on = picked.includes(i.id); return (
                  <button key={i.id} type="button" aria-pressed={on} onClick={() => pick(i.id)} className={`flex min-h-10 items-center gap-1.5 rounded-[3px] border-[1.5px] px-3 text-[.95rem] font-medium transition-colors duration-200 ${on ? 'border-tomato bg-tomato text-white' : 'border-line bg-white hover:border-ink'}`}>
                    {on && <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path className="draw" d="M5 12.5l4.6 4.5L19 7.5" /></svg>}{i.name}
                  </button>) })}
              </div>
            </fieldset>
          ))}
          {!shown.length && <p className="py-6 text-center text-ink-soft">مفيش مكون بالاسم ده عندنا. جربي اسم تاني.</p>}
        </div>
        <div className="border-t border-line bg-shelf px-5 py-4">
          <label className="flex min-h-11 items-center gap-3 text-sm lg:mb-2"><input type="checkbox" checked={staples} onChange={e => actions.setStaples(e.target.checked)} className="size-5 accent-tomato" />الملح والفلفل والزيت والسكر موجودين عندي</label>
          <div className="hidden lg:block">{runButton('w-full min-h-14')}</div>
        </div>
      </div>
    </section>
  )
}
