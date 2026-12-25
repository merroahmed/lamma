import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { CATEGORIES, ING } from '../data/ingredients'
import { RECIPE } from '../data/recipes'
import { num, people, plural, scale } from '../lib/quantity'
import { actions, useStore, type ShoppingItem } from '../store/store'
import { Icon } from '../components/Icon'
import { Empty } from './Home'

export function Shopping() {
  const list = useStore(s => s.shopping)
  const [text, setText] = useState('')
  useEffect(() => { document.title = 'قائمة المشتريات | لَمّة' }, [])
  const got = list.filter(i => i.done), gotKnown = got.some(i => !i.label)
  const groups = [...CATEGORIES.map(c => ({ name: c.name, items: list.filter(i => !i.label && ING[i.key]?.cat === c.id) })), { name: 'حاجات تانية', items: list.filter(i => i.label) }].filter(g => g.items.length)

  const row = (i: ShoppingItem) => (
    <li key={i.key} className="flex items-start gap-2 border-b border-line">
      <label className="flex min-h-14 grow items-start gap-4 py-3">
        <input type="checkbox" checked={i.done} onChange={() => actions.toggleBought(i.key)} className="mt-1 size-6 shrink-0 accent-tomato" />
        <span className={i.done ? 'text-ink-soft line-through' : ''}>
          <span className="text-lg font-bold">{i.label ?? ING[i.key].name}</span>
          {i.from.map(f => { const r = RECIPE[f.recipe], ri = r?.ingredients.find(x => x.id === i.key); return ri && <span key={f.recipe} className="block text-sm text-ink-soft">{scale(ri, r.serves, f.servings).text} لـ{r.name} ({people(f.servings)})</span> })}
        </span>
      </label>
      <button type="button" aria-label={`شيلي ${i.label ?? ING[i.key].name}`} onClick={() => actions.removeItem(i.key)} className="mt-1 grid size-12 shrink-0 place-items-center text-ink-soft hover:text-tomato"><Icon name="close" /></button>
    </li>
  )

  return (
    <div className="wrap max-w-3xl pt-14">
      <h1 className="display text-[clamp(2.5rem,6vw,4.5rem)]">قائمة المشتريات</h1>
      <form onSubmit={e => { e.preventDefault(); actions.addCustom(text); setText('') }} className="mt-6 flex gap-2">
        <input value={text} onChange={e => setText(e.target.value)} maxLength={60} aria-label="حاجة تضيفيها" placeholder="حاجة تانية ناقصة البيت؟" className="h-12 min-w-0 grow rounded-[4px] border-[1.5px] border-line px-4 placeholder:text-ink-soft focus:border-ink" />
        <button type="submit" className="btn btn-line">ضيفي</button>
      </form>
      {list.length ? (
        <>
          <p role="status" className="mt-6 text-ink-soft">{list.length === got.length ? 'جبتي كل حاجة.' : `فاضل ${plural(list.length - got.length, 'حاجة واحدة', 'حاجتين', 'حاجات', 'حاجة')}.`}</p>
          {groups.map(g => <section key={g.name} className="mt-7"><h2 className="display text-2xl text-tomato">{g.name}</h2><ul>{g.items.map(row)}</ul></section>)}
          {got.length > 0 && <div className="mt-8 flex flex-wrap gap-3">
            {gotKnown && <button type="button" onClick={actions.stockBought} className="btn btn-main">ضيفي اللي اشتريتيه لمكوناتك</button>}
            <button type="button" onClick={actions.clearBought} className="btn btn-line">امسحي اللي اشتريتيه ({num(got.length)})</button></div>}
        </>
      ) : <Empty title="القائمة فاضية" text="افتحي أي وصفة ودوسي «ضيفي الناقص للمشتريات»، والكميات هتتحسب على عدد الأفراد."><Link to="/" state={{ discover: true }} viewTransition className="btn btn-main">اختاري أكلة</Link></Empty>}
    </div>
  )
}
