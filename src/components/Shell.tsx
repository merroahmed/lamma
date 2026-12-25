import { useEffect, useRef, useState } from 'react'
import { Link, Outlet, ScrollRestoration, useLocation, useNavigate } from 'react-router'
import { useStore } from '../store/store'
import { num } from '../lib/quantity'
import { Icon } from './Icon'
import { Intro } from '../intro/Intro'

export function toDiscover(smooth = true) {
  const quiet = !smooth || matchMedia('(prefers-reduced-motion: reduce)').matches
  document.getElementById('discover')?.scrollIntoView({ behavior: quiet ? 'instant' : 'smooth', block: 'start' })
}

const seen = () => { try { return sessionStorage.getItem('lamma:intro') === '1' } catch { return false } }

export function Shell() {
  const loc = useLocation(), nav = useNavigate()
  const waiting = useStore(s => s.shopping.filter(i => !i.done).length)
  const [intro, setIntro] = useState(() => loc.pathname === '/' && !seen())
  const [entered, setEntered] = useState(false)
  const main = useRef<HTMLElement>(null), first = useRef(true)
  const onHome = loc.pathname === '/'

  useEffect(() => {
    if (first.current) { first.current = false; return }
    main.current?.focus({ preventScroll: true })
  }, [loc.pathname])
  useEffect(() => { if (entered) main.current?.focus({ preventScroll: true }) }, [entered])
  useEffect(() => { document.documentElement.style.overflow = intro ? 'hidden' : '' }, [intro])

  const endIntro = () => { try { sessionStorage.setItem('lamma:intro', '1') } catch { /* fine */ } setEntered(true); setIntro(false); scrollTo({ top: 0, behavior: 'instant' }) }
  const replay = () => { setEntered(false); if (!onHome) nav('/'); scrollTo({ top: 0, behavior: 'instant' }); setIntro(true) }
  const discover = () => { if (onHome) toDiscover(); else nav('/', { state: { discover: true }, viewTransition: true }) }

  const items = [
    { label: 'الرئيسية', short: 'الرئيسية', icon: 'home', to: '/' },
    { label: 'اختار مكوناتك', short: 'مكوناتك', icon: 'fridge', go: discover },
    { label: 'وصفاتي المفضلة', short: 'المفضلة', icon: 'heart', to: '/favorites' },
    { label: 'قائمة المشتريات', short: 'المشتريات', icon: 'list', to: '/shopping', n: waiting },
  ]
  const badge = (n?: number) => !!n && <span className="grid min-w-5 place-items-center rounded-full bg-tomato px-1 text-xs leading-5 font-bold text-white">{num(n)}<span className="sr-only"> حاجة لسه</span></span>
  const home = (e: React.MouseEvent) => { if (onHome) { e.preventDefault(); scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' }) } }

  return (
    <>
      <ScrollRestoration getKey={l => (l.pathname === '/' ? '/' : l.pathname + l.key)} />
      {intro && <Intro onDone={endIntro} />}
      <div inert={intro} className="flex min-h-dvh flex-col">
        <a href="#main" onClick={e => { e.preventDefault(); main.current?.focus() }} className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:right-2 focus:z-50 focus:bg-ink focus:px-4 focus:py-2 focus:text-white">انتقلي للمحتوى</a>
        <header className="sticky top-0 z-30 border-b border-line bg-white">
          <div className="wrap flex h-(--header) items-center justify-between gap-6">
            <Link to="/" onClick={home} viewTransition className="flex items-baseline gap-2.5" aria-label="LAMMA لَمّة، الرئيسية">
              <span className="display text-[2rem] text-tomato" lang="en">LAMMA</span>
              <span className="display text-xl text-ink">لَمّة</span>
            </Link>
            <nav aria-label="القائمة الرئيسية" className="hidden items-stretch gap-8 self-stretch md:flex">
              {items.map(i => {
                const on = i.to === loc.pathname
                const cls = `relative flex items-center gap-2 font-medium transition-colors hover:text-tomato after:absolute after:inset-x-0 after:-bottom-px after:h-[3px] after:origin-right after:bg-tomato after:transition-transform after:duration-300 ${on ? 'text-tomato after:scale-x-100' : 'after:scale-x-0 hover:after:scale-x-100'}`
                return i.to ? <Link key={i.label} to={i.to} viewTransition onClick={i.to === '/' ? home : undefined} aria-current={on ? 'page' : undefined} className={cls}>{i.label}{badge(i.n)}</Link>
                  : <button key={i.label} type="button" onClick={i.go} className={cls}>{i.label}</button>
              })}
            </nav>
          </div>
        </header>
        <main ref={main} id="main" tabIndex={-1} className={`grow outline-none ${entered ? 'hero-enter' : ''}`}><Outlet /></main>
        <footer className="mt-24 bg-shelf pb-24 md:pb-0">
          <div className="glass-edge" />
          <div className="wrap flex flex-wrap items-end justify-between gap-8 py-12">
            <p className="display max-w-md text-3xl">من اللي في التلاجة...<br /><span className="text-tomato">نعمل لَمّة.</span></p>
            <div className="flex flex-wrap gap-x-7 gap-y-2 text-sm font-medium">
              <button type="button" onClick={replay} className="min-h-11 underline decoration-line decoration-2 underline-offset-8 hover:decoration-tomato">شوفي المقدمة تاني</button>
              <Link to="/credits" viewTransition className="flex min-h-11 items-center underline decoration-line decoration-2 underline-offset-8 hover:decoration-tomato">مصادر الصور والوصفات</Link>
            </div>
          </div>
        </footer>
        <nav aria-label="التنقل السريع" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] md:hidden">
          {items.map(i => {
            const on = i.to === loc.pathname
            const cls = `relative flex min-h-16 flex-col items-center justify-center gap-0.5 text-xs font-medium ${on ? 'text-tomato' : 'text-ink-soft'}`
            const inner = <><Icon name={i.icon} fill={on && i.icon === 'heart'} />{i.short}{!!i.n && <span className="absolute top-1.5 right-[calc(50%-1.6rem)]">{badge(i.n)}</span>}</>
            return i.to ? <Link key={i.label} to={i.to} viewTransition onClick={i.to === '/' ? home : undefined} aria-current={on ? 'page' : undefined} className={cls}>{inner}</Link>
              : <button key={i.label} type="button" onClick={i.go} className={cls}>{inner}</button>
          })}
        </nav>
      </div>
    </>
  )
}
