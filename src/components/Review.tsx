import { useEffect, useState } from 'react'
import type { Recipe } from '../data/types'
import { num, plural } from '../lib/quantity'
import { actions, useStore } from '../store/store'
import { cloudEnabled, community, type Community } from '../store/cloud'
import { Icon } from './Icon'

const WORDS = ['', 'ماعجبتنيش', 'مش قد كده', 'كويسة', 'حلوة', 'تحفة']
const stars = (n: number) => <span className="inline-flex text-tomato" role="img" aria-label={`${num(n)} من ${num(5)}`}>{[1, 2, 3, 4, 5].map(i => <Icon key={i} name="star" size={20} fill={i <= Math.round(n)} />)}</span>

export function ReviewForm({ recipe }: { recipe: Recipe }) {
  const mine = useStore(s => s.reviews[recipe.id])
  const [edit, setEdit] = useState(!mine), [rating, setRating] = useState(mine?.rating ?? 0), [text, setText] = useState(mine?.text ?? ''), [again, setAgain] = useState<boolean | null>(mine?.again ?? null), [err, setErr] = useState('')
  const send = (e: React.FormEvent) => {
    e.preventDefault()
    if (!rating) return setErr('اختاري عدد النجوم الأول.')
    if (again === null) return setErr('قولي لنا هتعمليها تاني ولا لأ.')
    setErr(''); actions.saveReview({ recipe: recipe.id, rating, text: text.trim(), again }); setEdit(false)
  }
  return (
    <section aria-labelledby="review" className="rise bg-shelf p-6 sm:p-10">
      <h2 id="review" className="display text-3xl">عملتي الأكلة؟ قولي لنا رأيك بصراحة!</h2>
      {!edit && mine ? (
        <div className="mt-4" role="status">
          <p className="flex flex-wrap items-center gap-3 font-medium">رأيك اتسجل {stars(mine.rating)}</p>
          {mine.text && <p className="mt-2 whitespace-pre-wrap">{mine.text}</p>}
          <p className="mt-1 text-ink-soft">{mine.again ? 'هتعمليها تاني.' : 'مش هتعمليها تاني.'}</p>
          <p className="mt-3 text-sm text-ink-soft">{!cloudEnabled ? 'محفوظ على الجهاز ده بس.' : mine.synced ? 'محفوظ في قاعدة البيانات.' : 'محفوظ على الجهاز، وهيتبعت أول ما النت يرجع.'}</p>
          <button type="button" onClick={() => setEdit(true)} className="btn btn-line mt-4">عدّلي رأيك</button>
        </div>
      ) : (
        <form onSubmit={send} noValidate className="mt-5 grid gap-6">
          <fieldset><legend className="mb-1 font-bold">تقييمك</legend>
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map(i => <label key={i} className="relative grid size-12 place-items-center rounded-[4px] text-tomato has-focus-visible:outline-3 has-focus-visible:outline-orange"><input type="radio" name="rating" value={i} checked={rating === i} onChange={() => setRating(i)} className="absolute inset-0 size-full cursor-pointer opacity-0" aria-label={`${plural(i, 'نجمة', 'نجمتين', 'نجوم')}: ${WORDS[i]}`} /><Icon name="star" size={34} fill={i <= rating} className={i === rating ? 'pop' : ''} /></label>)}
              <span className="mr-2 font-medium">{WORDS[rating]}</span>
            </div>
          </fieldset>
          <fieldset><legend className="mb-2 font-bold">هتعمليها تاني؟</legend>
            <div className="flex gap-2">{[true, false].map(v => <label key={String(v)} className={`btn border-[1.5px] has-focus-visible:outline-3 has-focus-visible:outline-orange ${again === v ? 'border-tomato bg-tomato text-white' : 'border-line bg-white hover:border-ink'}`}><input type="radio" name="again" checked={again === v} onChange={() => setAgain(v)} className="sr-only" />{v ? 'أيوه' : 'لأ'}</label>)}</div>
          </fieldset>
          <label className="grid gap-2 font-bold">رأيك بالتفصيل (اختياري)<textarea value={text} onChange={e => setText(e.target.value)} maxLength={1000} rows={3} placeholder="إيه اللي عجبك وإيه اللي كنتي هتغيريه؟" className="rounded-[4px] border-[1.5px] border-line bg-white p-3 font-normal placeholder:text-ink-soft focus:border-ink" /></label>
          {err && <p role="alert" className="font-bold text-tomato-deep">{err}</p>}
          <button type="submit" className="btn btn-main justify-self-start">ابعتي رأيك</button>
        </form>
      )}
    </section>
  )
}

/** Shown only when the shared database really holds reviews for this dish. */
export function OthersSaid({ recipe }: { recipe: Recipe }) {
  const [c, setC] = useState<Community | null>(null)
  useEffect(() => { let live = true; community(recipe.id).then(r => live && setC(r)); return () => { live = false } }, [recipe.id])
  if (!c) return null
  return (
    <section aria-labelledby="others" className="mt-16">
      <h2 id="others" className="display text-3xl">اللي عملوها قالوا</h2>
      <p className="mt-2 flex items-center gap-3">{stars(c.average)} {num(Math.round(c.average * 10) / 10)} من {plural(c.count, 'رأي واحد', 'رأيين', 'آراء', 'رأي')}</p>
      <ul className="mt-5 grid gap-6 md:grid-cols-2">{c.latest.map((r, i) => <li key={i} className="border-t border-line pt-4">{stars(r.rating)}<p className="mt-1 whitespace-pre-wrap">{r.body}</p></li>)}</ul>
    </section>
  )
}
