import { useEffect } from 'react'
import { PHOTOS } from '../data/photos'
import { RECIPES } from '../data/recipes'

export function Credits() {
  useEffect(() => { document.title = 'المصادر | لَمّة' }, [])
  return (
    <div className="wrap max-w-4xl pt-14">
      <h1 className="display text-[clamp(2.5rem,6vw,4.5rem)]">مصادر الصور والوصفات</h1>
      <p className="mt-4 text-lg">الوصفات مكتوبة لِلَمّة على الطريقة المصرية المعروفة لكل أكلة. الصور لمصورين نشروها برخص تسمح باستخدامها، واتعمل لها قص وتصغير بس.</p>
      <ul className="mt-8">{RECIPES.map(r => { const p = PHOTOS[r.id]; return (
        <li key={r.id} className="flex items-center gap-4 border-b border-line py-3">
          <img src={p.src} alt="" loading="lazy" className="size-16 shrink-0 object-cover" />
          <div className="min-w-0"><p className="font-bold">{r.name}</p><p className="truncate text-sm text-ink-soft" dir="ltr"><a href={p.page} target="_blank" rel="noreferrer" className="underline underline-offset-4 hover:text-tomato">{p.title}</a>, {p.author}, {p.licenseUrl ? <a href={p.licenseUrl} target="_blank" rel="noreferrer" className="underline underline-offset-4 hover:text-tomato">{p.license}</a> : p.license}</p></div>
        </li>) })}</ul>
      <h2 className="display mt-12 text-3xl">المقدمة</h2>
      <p className="mt-2">الفيلم والموسيقى معمولين مخصوص للموقع. بعض موديلات المطبخ والأكل من <a className="underline" href="https://polyhaven.com" target="_blank" rel="noreferrer">Poly Haven</a>، وأجسام الشخصيات من <a className="underline" href="http://www.makehumancommunity.org" target="_blank" rel="noreferrer">MakeHuman</a>، والاتنين برخصة CC0.</p>
    </div>
  )
}
