import { DURATION } from './film'

/** The whole soundtrack, synthesised: room, garden, a plucked string, footsteps, the fridge, and the rush of light. */
export async function renderScore() {
  const sr = 48000, ac = new OfflineAudioContext(2, Math.ceil(DURATION * sr), sr)
  const master = ac.createGain(); master.gain.value = .9
  const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 3; master.connect(comp).connect(ac.destination)
  let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  // a small warm room
  const ir = ac.createBuffer(2, sr * 2.2, sr)
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0; for (let i = 0; i < d.length; i++) { const t = i / sr; lp += ((rnd() * 2 - 1) - lp) * (.5 * Math.exp(-t * 1.2) + .06); d[i] = lp * Math.exp(-t * 3) } }
  const rev = ac.createConvolver(); rev.buffer = ir; const wet = ac.createGain(); wet.gain.value = .5; rev.connect(wet).connect(master)
  const out = (g: number, pan = 0, send = .4) => { const a = ac.createGain(); a.gain.value = g; const p = ac.createStereoPanner(); p.pan.value = pan; a.connect(p); p.connect(master); const s = ac.createGain(); s.gain.value = send; p.connect(s).connect(rev); return a }
  const noise = (dur: number) => { const b = ac.createBuffer(1, Math.ceil(dur * sr), sr), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = rnd() * 2 - 1; const s = ac.createBufferSource(); s.buffer = b; return s }
  const env = (p: AudioParam, pts: [number, number][]) => { p.setValueAtTime(pts[0][1], pts[0][0]); for (const [t, v] of pts.slice(1)) p.linearRampToValueAtTime(v, t) }
  const filt = (type: BiquadFilterType, f: number, q = .7) => { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b }
  // room tone
  { const n = noise(DURATION), g = ac.createGain(); env(g.gain, [[0, 0], [2, .05], [22, .05], [25, 0]]); n.connect(filt('lowpass', 320)).connect(g).connect(master); n.start(0) }
  // birds beyond the window
  for (const [t, pan] of [[.9, .5], [1.5, .55], [4.9, .2], [8.9, -.3], [13.3, .4]] as const) for (let i = 0; i < 3; i++) {
    const o = ac.createOscillator(), g = ac.createGain(), s = t + i * .13, f = 3100 + rnd() * 900
    o.frequency.setValueAtTime(f, s); o.frequency.exponentialRampToValueAtTime(f * 1.25, s + .04); o.frequency.exponentialRampToValueAtTime(f * .9, s + .09)
    env(g.gain, [[s, 0], [s + .02, .012], [s + .09, 0]]); o.connect(g).connect(out(1, pan, .9)); o.start(s); o.stop(s + .1)
  }
  // plucked string (Karplus-Strong), nylon, close to an oud
  const pluck = (t: number, f: number, g = .3, pan = 0) => {
    const N = Math.round(sr / f), len = Math.ceil(sr * 2.6), b = ac.createBuffer(1, len, sr), d = b.getChannelData(0), r = new Float32Array(N)
    let lp = 0; for (let i = 0; i < N; i++) { lp += ((rnd() * 2 - 1) - lp) * .42; r[i] = lp }
    for (let i = 0; i < N; i++) r[i] -= .55 * r[(i + Math.round(N * .18)) % N]
    for (let i = 0; i < len; i++) { const k = i % N; d[i] = r[k]; r[k] = .4965 * (r[k] + r[(k + 1) % N]) }
    const s = ac.createBufferSource(); s.buffer = b; s.connect(filt('lowpass', 2600)).connect(out(g, pan, .55)); s.start(t)
  }
  const D = 146.83, note = (n: number) => D * 2 ** (n / 12) // around D, a warm major with a flat seventh now and then
  const seq: [number, number, number][] = [
    [1.0, 0, .34], [1.0, 7, .2], [1.75, 12, .26], [2.1, 14, .24], [2.45, 16, .28], [3.2, 14, .22],
    [4.6, 9, .24], [5.0, 12, .2], [5.4, 7, .24], [6.6, -5, .3], [6.6, 4, .2], [7.3, 11, .2],
    [7.95, 16, .3], [8.1, 19, .28], [8.25, 21, .3], [9.0, 0, .24], [9.95, 17, .26], [10.25, 12, .26], [10.9, 5, .24],
    [11.65, 19, .3], [11.85, 16, .24], [12.05, 19, .28], [12.25, 24, .3], [13.2, -2, .28], [13.2, 9, .2], [14.4, 7, .22], [15.2, 5, .22], [16.0, 4, .24],
  ]
  for (const [t, n, g] of seq) pluck(t, note(n), g * 1.5, (n % 5) * .05)
  // soft pad that opens with the door
  const pad = (n: number, t0: number, t1: number, t2: number, g: number) => { for (const det of [-5, 4]) { const o = ac.createOscillator(); o.type = 'triangle'; o.frequency.value = note(n); o.detune.value = det; const a = ac.createGain(); env(a.gain, [[t0, 0], [t1, g], [t2, 0]]); const f = filt('lowpass', 500); f.frequency.setValueAtTime(400, t0); f.frequency.linearRampToValueAtTime(3000, t1); o.connect(f).connect(a).connect(out(1, det / 12, .8)); o.start(t0); o.stop(Math.min(t2, DURATION)) } }
  pad(-12, .4, 4, 13, .035); pad(-5, .6, 5, 13, .02)
  for (const [n, g] of [[0, .045], [7, .04], [12, .035], [16, .035], [19, .03], [26, .02]]) pad(n, 17, 24.4, DURATION, g)
  // steps
  for (const [i, t] of [14.75, 15.25, 15.75, 16.2].entries()) { const n = noise(.12), g = ac.createGain(); env(g.gain, [[t, 0], [t + .006, .3], [t + .1, 0]]); n.connect(filt('lowpass', 260)).connect(g).connect(out(1, -.1 - i * .05, .25)); n.start(t) }
  // fridge: seal, latch, hum, bottles
  { const n = noise(.3), g = ac.createGain(); env(g.gain, [[16.92, 0], [16.99, .18], [17.2, 0]]); n.connect(filt('bandpass', 900, .8)).connect(g).connect(out(1, -.2, .3)); n.start(16.92)
    const o = ac.createOscillator(), a = ac.createGain(); o.frequency.setValueAtTime(130, 17); o.frequency.exponentialRampToValueAtTime(52, 17.12); env(a.gain, [[17, 0], [17.008, .4], [17.2, 0]]); o.connect(a).connect(out(1, -.2, .3)); o.start(17); o.stop(17.25)
    for (const f of [50, 100, 150]) { const h = ac.createOscillator(), b = ac.createGain(); h.frequency.value = f; env(b.gain, [[17.1, 0], [18.2, 1.4 / f], [22, 1.6 / f], [25, 0]]); h.connect(b).connect(out(1, -.1, .1)); h.start(17.1); h.stop(25) }
    for (const [t, f] of [[17.75, 2350], [17.86, 3120], [18.7, 2710]]) { const c = ac.createOscillator(), b = ac.createGain(); c.frequency.value = f; env(b.gain, [[t, 0], [t + .002, .03], [t + .25, 0]]); c.connect(b).connect(out(1, -.4, .7)); c.start(t); c.stop(t + .3) } }
  // the rush into the light
  { const n = noise(6), f = filt('bandpass', 300, .6), g = ac.createGain(); f.frequency.setValueAtTime(220, 20.3); f.frequency.exponentialRampToValueAtTime(3800, 25); env(g.gain, [[20.3, 0], [23.6, .1], [24.9, .16], [26.2, 0]]); n.connect(f).connect(g).connect(out(1, 0, .6)); n.start(20.3) }
  for (const [i, n] of [12, 16, 19, 24, 28].entries()) pluck(24.7 + i * .1, note(n), .34, -.3 + i * .15)
  return ac.startRendering()
}
