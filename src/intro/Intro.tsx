import { useCallback, useEffect, useRef, useState } from 'react'
import { Icon } from '../components/Icon'
import tracks from './track.json'

type Who = 'mother' | 'girl' | 'boy' | 'small'
type Line = { who: Who; text: string; from: number; to: number; tone: string; tilt: number }
/** Times match the acting in tools/film/film.ts */
const LINES: Line[] = [
  { who: 'mother', text: 'هتتغدوا إيه النهارده يا حبايبي؟', from: 3.4, to: 7.2, tone: 'bg-white text-ink', tilt: 0 },
  { who: 'small', text: 'أي حاجة يا ماما!', from: 7.95, to: 10.3, tone: 'bg-orange text-ink', tilt: -3 },
  { who: 'boy', text: 'مش عارف!', from: 9.95, to: 12, tone: 'bg-ink text-white', tilt: 2 },
  { who: 'girl', text: 'اعملي أي حاجة حلوة!', from: 11.7, to: 14.4, tone: 'bg-tomato text-white', tilt: -2 },
]
type Track = Record<Who, number[]>[]
const FILM_SIZE = { wide: [1600, 900], tall: [720, 1280] } as const
const quiet = () => matchMedia('(prefers-reduced-motion: reduce)').matches

export function Intro({ onDone }: { onDone: () => void }) {
  const [still, setStill] = useState(quiet)
  return still ? <Storyboard onDone={onDone} /> : <Film onDone={onDone} onFail={() => setStill(true)} />
}

const Skip = ({ onDone }: { onDone: () => void }) => (
  <button type="button" onClick={onDone} className="btn min-h-12 border-[1.5px] border-white bg-ink/70 px-5 text-white hover:bg-white hover:text-ink">تخطي المقدمة</button>
)

function Film({ onDone, onFail }: { onDone: () => void; onFail: () => void }) {
  const video = useRef<HTMLVideoElement>(null), title = useRef<HTMLDivElement>(null), lines = useRef<(HTMLParagraphElement | null)[]>([])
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
    v.play().catch(e => { if (e.name === 'NotAllowedError') setBlocked(true) })
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') leave(true) }
    addEventListener('keydown', key)
    // a connection too slow for a film gets the storyboard instead of a black screen
    const slow = setTimeout(() => { if (v.readyState < 3) onFail() }, 12000)

    let raf = 0
    const [fw, fh] = FILM_SIZE[layout], track = tracks[layout] as unknown as Track
    const tick = () => {
      raf = requestAnimationFrame(tick)
      const t = v.currentTime, W = innerWidth, H = innerHeight, k = Math.max(W / fw, H / fh)
      if (title.current) title.current.style.opacity = String(Math.max(0, Math.min(1, (t - .2) / .6, (3 - t) / .6)))
      LINES.forEach((l, i) => {
        const el = lines.current[i]; if (!el) return
        const on = t >= l.from && t < l.to
        el.dataset.on = String(on)
        if (t < l.from - .3 || t > l.to + .5) return
        const a = track[Math.min(track.length - 1, Math.floor(t * 4))][l.who], b = track[Math.min(track.length - 1, Math.floor(t * 4) + 1)][l.who], m = (t * 4) % 1
        const px = ((a[0] + (b[0] - a[0]) * m) - .5) * fw * k + W / 2, py = ((a[1] + (b[1] - a[1]) * m) - .5) * fh * k + H / 2
        const w = el.offsetWidth, h = el.offsetHeight, pad = 16
        // the mother's line sits beside her toward the children; the children's float over their heads
        const x = Math.min(W - w - pad, Math.max(pad, l.who === 'mother' ? px + W * .02 : px - w / 2)), y = Math.min(H - h - 110, Math.max(84, py - h - H * .075))
        el.style.transform = `translate3d(${x}px, ${y}px, 0)`
      })
      if (t > 26.1) leave(true)
    }
    raf = requestAnimationFrame(tick)
    return () => { cancelAnimationFrame(raf); clearTimeout(slow); removeEventListener('keydown', key) }
  }, [layout, leave, onFail])

  return (
    <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label="مقدمة لَمّة" className={`fixed inset-0 z-50 overflow-hidden outline-none transition-opacity duration-400 ${leaving ? 'opacity-0' : ''} ${ready ? 'bg-white' : 'bg-[#120c09]'}`}>
      <video ref={video} src={`./film/intro-${layout}.mp4`} muted={muted} playsInline preload="auto" onPlaying={() => { setReady(true); setBlocked(false) }} onEnded={() => leave(true)} onError={onFail} className="absolute inset-0 size-full bg-[#120c09] object-cover" aria-hidden="true" tabIndex={-1} />
      <div ref={title} className="pointer-events-none absolute inset-x-0 top-[5vh] text-center text-white" style={{ opacity: 0 }}>
        <p className="display text-[clamp(4rem,9vw,8rem)] drop-shadow-[0_2px_30px_rgb(18_12_9/.8)]">لَمّة</p>
      </div>
      <div className="pointer-events-none absolute inset-0" dir="ltr">
        {LINES.map((l, i) => (
          <p key={l.text} dir="rtl" ref={el => { lines.current[i] = el }} data-on="false" className="group absolute top-0 left-0 w-max max-w-[calc(100vw-2rem)]">
            <span className={`display block origin-bottom scale-50 rotate-0 px-5 pt-3 pb-2 opacity-0 transition-[scale,opacity,rotate] duration-300 ease-settle group-data-[on=true]:scale-100 group-data-[on=true]:rotate-(--tilt) group-data-[on=true]:opacity-100 ${l.tone} ${l.who === 'mother' ? 'text-[clamp(1.6rem,4.2vw,3.6rem)]' : 'text-[clamp(1.4rem,3.2vw,2.75rem)]'}`} style={{ '--tilt': `${l.tilt}deg` } as React.CSSProperties}>
              {l.text.split(' ').map((w, k) => <span key={k} className="inline-block translate-y-3 opacity-0 transition duration-300 ease-settle group-data-[on=true]:translate-y-0 group-data-[on=true]:opacity-100" style={{ transitionDelay: `${120 + k * 110}ms` }}>{w}&nbsp;</span>)}
            </span>
          </p>
        ))}
      </div>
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
