import { useCallback, useEffect, useRef, useState } from 'react'
import { Icon } from '../components/Icon'

type Who = 'mother' | 'girl' | 'boy' | 'small'
type Line = { who: Who; text: string; tone: string }
/** What the film says in giant type, for the still version and for screen readers */
const LINES: Line[] = [
  { who: 'mother', text: 'هتتغدوا إيه النهارده يا حبايبي؟', tone: 'bg-white text-ink' },
  { who: 'small', text: 'أي حاجة يا ماما!', tone: 'bg-orange text-ink' },
  { who: 'boy', text: 'مش عارف!', tone: 'bg-ink text-white' },
  { who: 'girl', text: 'اعملي أي حاجة حلوة!', tone: 'bg-tomato text-white' },
]
/** The film is pure white from here on; the page takes over before it ends */
const WHITE_AT = 12.5
const quiet = () => matchMedia('(prefers-reduced-motion: reduce)').matches

export function Intro({ onDone }: { onDone: () => void }) {
  const [still, setStill] = useState(quiet)
  return still ? <Storyboard onDone={onDone} /> : <Film onDone={onDone} onFail={() => setStill(true)} />
}

const Skip = ({ onDone }: { onDone: () => void }) => (
  <button type="button" onClick={onDone} className="btn min-h-12 border-[1.5px] border-white bg-ink/70 px-5 text-white hover:bg-white hover:text-ink">تخطي المقدمة</button>
)

function Film({ onDone, onFail }: { onDone: () => void; onFail: () => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const [layout] = useState<'wide' | 'tall'>(() => (innerWidth < innerHeight ? 'tall' : 'wide'))
  const [muted, setMuted] = useState(true), [blocked, setBlocked] = useState(false), [leaving, setLeaving] = useState(false), [ready, setReady] = useState(false)
  const box = useRef<HTMLDivElement>(null), over = useRef(false)

  const leave = useCallback((fade: boolean) => {
    if (over.current) return
    over.current = true; video.current?.pause()
    if (!fade) return onDone()
    setLeaving(true); setTimeout(onDone, 420)
  }, [onDone])

  useEffect(() => {
    const v = video.current!
    box.current?.focus({ preventScroll: true })
    let started = false
    const start = () => { if (started) return; started = true; v.play().catch(e => { if (e.name === 'NotAllowedError') setBlocked(true) }) }
    // begin once it can run to the end without stopping, or after a few seconds with whatever has arrived
    if (v.readyState === 4) start(); else v.addEventListener('canplaythrough', start, { once: true })
    const soon = setTimeout(start, 6000)
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') leave(true) }
    addEventListener('keydown', key)
    // a connection too slow for a film gets the storyboard; a film that has begun is never swapped out
    const slow = setTimeout(() => { if (!v.currentTime) onFail() }, 14000)

    let raf = 0
    const tick = () => { raf = requestAnimationFrame(tick); if (v.currentTime > WHITE_AT) leave(true) }
    raf = requestAnimationFrame(tick)
    return () => { cancelAnimationFrame(raf); clearTimeout(soon); clearTimeout(slow); removeEventListener('keydown', key) }
  }, [leave, onFail])

  return (
    <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label="مقدمة لَمّة" className={`fixed inset-0 z-50 overflow-hidden outline-none transition-opacity duration-400 ${leaving ? 'opacity-0' : ''} ${ready ? 'bg-white' : 'bg-[#120c09]'}`}>
      <video ref={video} muted={muted} playsInline preload="auto" onPlaying={() => { setReady(true); setBlocked(false) }} onEnded={() => leave(true)} className="absolute inset-0 size-full bg-[#120c09] object-cover" aria-hidden="true" tabIndex={-1}>
        <source src={`./film/intro-${layout}.webm`} type='video/webm; codecs="vp9, opus"' />
        <source src={`./film/intro-${layout}.mp4`} type="video/mp4" onError={onFail} />
      </video>
      {!ready && <p aria-hidden="true" className="display pointer-events-none absolute inset-0 grid animate-pulse place-items-center text-[clamp(4rem,12vw,9rem)] text-white motion-reduce:animate-none">لَمّة</p>}
      <ul className="sr-only">{LINES.map(l => <li key={l.text}>{l.text}</li>)}</ul>
      <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-3 p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:p-8">
        <Skip onDone={() => leave(true)} />
        <button type="button" aria-pressed={!muted} onClick={() => setMuted(!muted)} className="btn min-h-12 bg-ink/70 px-4 text-white hover:bg-ink"><Icon name={muted ? 'mute' : 'sound'} />{muted ? 'شغّلي الصوت' : 'اقفلي الصوت'}</button>
      </div>
      {blocked && <div className="absolute inset-0 grid place-items-center"><button type="button" onClick={() => video.current?.play()} className="btn btn-main min-h-14 px-8 text-xl">شغّلي المقدمة</button></div>}
    </div>
  )
}

/** The same story told in three stills: for reduced motion, or when the film cannot play. */
function Storyboard({ onDone }: { onDone: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    ref.current?.focus()
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onDone() }
    addEventListener('keydown', key); return () => removeEventListener('keydown', key)
  }, [onDone])
  const frames = [
    { n: 1, alt: 'أم في المطبخ بتسأل أولادها، وكلهم ظلال قدام شباك منور', lines: [LINES[0]] },
    { n: 2, alt: 'الأولاد حوالين ترابيزة المطبخ بيردوا عليها', lines: LINES.slice(1) },
    { n: 3, alt: 'الأم فتحت التلاجة ونورها طالع على المطبخ', lines: [] },
  ]
  return (
    <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label="مقدمة لَمّة" className="fixed inset-0 z-50 overflow-y-auto overscroll-contain bg-ink text-white outline-none">
      <div className="mx-auto grid max-w-7xl gap-6 p-5 pb-28 sm:p-8 sm:pb-28 lg:min-h-full lg:grid-cols-3 lg:content-center">
        <h1 className="display text-5xl lg:col-span-3">لَمّة</h1>
        {frames.map(f => (
          <figure key={f.n}><img src={`./film/still-wide-${f.n}.webp`} alt={f.alt} width={1600} height={900} className="aspect-video w-full object-cover" />
            <figcaption className="mt-3 grid justify-items-start gap-2">{f.lines.map(l => <p key={l.text} className={`display px-4 pt-2 pb-1 text-2xl ${l.who === 'boy' ? 'bg-white text-ink' : l.tone}`}>{l.text}</p>)}{f.n === 3 && <p className="display text-3xl">تعالوا نشوف في إيه في التلاجة...</p>}</figcaption></figure>
        ))}
      </div>
      <div className="fixed inset-x-0 bottom-0 flex justify-between gap-3 bg-ink p-5"><Skip onDone={onDone} /><button type="button" onClick={onDone} className="btn btn-main">افتحي التلاجة</button></div>
    </div>
  )
}
