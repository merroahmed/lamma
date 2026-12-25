import { DURATION } from './film'

/** The whole soundtrack, synthesised at 120 beats a minute: hand drum, plucked string, a rush of air into every cut, the fridge. */
export async function renderScore() {
  const sr = 48000, ac = new OfflineAudioContext(2, Math.ceil(DURATION * sr), sr)
  const master = ac.createGain(); master.gain.value = .6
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
  // plucked string (Karplus-Strong), nylon, close to an oud
  const pluck = (t: number, f: number, g = .3, pan = 0) => {
    const N = Math.round(sr / f), len = Math.ceil(sr * 2.6), b = ac.createBuffer(1, len, sr), d = b.getChannelData(0), r = new Float32Array(N)
    let lp = 0; for (let i = 0; i < N; i++) { lp += ((rnd() * 2 - 1) - lp) * .42; r[i] = lp }
    for (let i = 0; i < N; i++) r[i] -= .55 * r[(i + Math.round(N * .18)) % N]
    for (let i = 0; i < len; i++) { const k = i % N; d[i] = r[k]; r[k] = .4965 * (r[k] + r[(k + 1) % N]) }
    const s = ac.createBufferSource(); s.buffer = b; s.connect(filt('lowpass', 2600)).connect(out(g, pan, .55)); s.start(t)
  }
  const D = 146.83, note = (n: number) => D * 2 ** (n / 12) // around D, a warm major with a flat seventh now and then
  // soft pad that opens with the door
  const pad = (n: number, t0: number, t1: number, t2: number, g: number) => { for (const det of [-5, 4]) { const o = ac.createOscillator(); o.type = 'triangle'; o.frequency.value = note(n); o.detune.value = det; const a = ac.createGain(); env(a.gain, [[t0, 0], [t1, g], [t2, 0]]); const f = filt('lowpass', 500); f.frequency.setValueAtTime(400, t0); f.frequency.linearRampToValueAtTime(3000, t1); o.connect(f).connect(a).connect(out(1, det / 12, .8)); o.start(t0); o.stop(Math.min(t2, DURATION)) } }
  // hand drum: a round low stroke in the middle of the skin, a sharp one on the rim
  const dum = (t: number, g = .8) => { const o = ac.createOscillator(), a = ac.createGain(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(62, t + .09); env(a.gain, [[t, 0], [t + .004, g], [t + .1, g * .45], [t + .38, 0]]); o.connect(a).connect(out(1, 0, .2)); o.start(t); o.stop(t + .4) }
  const tek = (t: number, g = .25, pan = .2) => { const n = noise(.09), a = ac.createGain(); env(a.gain, [[t, 0], [t + .002, g], [t + .07, 0]]); n.connect(filt('bandpass', 2900, 1.6)).connect(a).connect(out(1, pan, .35)); n.start(t) }
  // air rushing into a cut, and the weight that lands on it
  const rush = (to: number, len = .4, g = .22) => { const n = noise(len + .15), f = filt('bandpass', 500, .8), a = ac.createGain(), t = to - len; f.frequency.setValueAtTime(350, t); f.frequency.exponentialRampToValueAtTime(5200, to); env(a.gain, [[t, 0], [to - .02, g], [to + .12, 0]]); n.connect(f).connect(a).connect(out(1, 0, .4)); n.start(t) }
  const hit = (t: number, g = 1) => { const o = ac.createOscillator(), a = ac.createGain(); o.frequency.setValueAtTime(95, t); o.frequency.exponentialRampToValueAtTime(34, t + .3); env(a.gain, [[t, 0], [t + .005, g], [t + .7, 0]]); o.connect(a).connect(out(1, 0, .5)); o.start(t); o.stop(t + .75); tek(t, .3 * g, 0) }
  const chord = (t: number, ns: number[], g = .3) => ns.forEach((n, i) => pluck(t + i * .012, note(n), g, (i - 1) * .2))

  // the lights
  hit(.1, .9); chord(.1, [-12, 0, 7], .4); rush(1.5)
  for (const [t, n] of [[.5, 12], [.75, 14], [1, 16], [1.25, 14]]) pluck(t, note(n), .36, .1)
  // the question
  hit(1.5); for (const [t, n] of [[1.58, 7], [1.95, 9], [2.4, 11], [2.5, 12], [2.75, 9], [3, 7], [3.25, 11]]) pluck(t, note(n), .4, -.1)
  rush(4, .55, .34)
  // the answers: full groove
  for (const [t, ns] of [[4, [0, 7, 12]], [5, [-5, 2, 11]], [6, [-3, 4, 12]]] as [number, number[]][]) { hit(t); chord(t, ns, .44); if (t > 4) rush(t, .25, .2) }
  for (const [t, n] of [[4.25, 16], [4.5, 19], [4.75, 16], [5.25, 14], [5.5, 11], [6.25, 16], [6.5, 21], [6.75, 24]]) pluck(t, note(n), .42, .15)
  for (let b = 0; b < 6; b++) { const t = 4 + b * .5; if (b % 2) dum(t, .7); tek(t + .125, .1, -.3); tek(t + .25, .24, .3); tek(t + .375, .12, -.3) }
  for (let t = 2; t < 4; t += .5) { dum(t, .45); tek(t + .25, .13) }
  // the whip, the hand, held breath
  hit(7, .8); rush(7.5, .4, .34); dum(7.5, .8); pluck(7.5, note(-5), .5); dum(8, .5); tek(8.12, .12); tek(8.25, .2); tek(8.31, .2); tek(8.375, .26); tek(8.43, .3)
  // the door: seal, hum, bottles, light
  { const n = noise(.3), g = ac.createGain(); env(g.gain, [[8.42, 0], [8.49, .3], [8.68, 0]]); n.connect(filt('bandpass', 900, .8)).connect(g).connect(out(1, -.2, .3)); n.start(8.42)
    for (const f of [50, 100, 150]) { const h = ac.createOscillator(), b = ac.createGain(); h.frequency.value = f; env(b.gain, [[8.5, 0], [8.8, 1.4 / f], [12, 1.4 / f], [12.6, 0]]); h.connect(b).connect(out(1, -.1, .1)); h.start(8.5); h.stop(12.7) }
    for (const [t, f] of [[8.7, 2350], [8.78, 3120], [9.05, 2710]]) { const c = ac.createOscillator(), b = ac.createGain(); c.frequency.value = f; env(b.gain, [[t, 0], [t + .002, .04], [t + .25, 0]]); c.connect(b).connect(out(1, -.4, .7)); c.start(t); c.stop(t + .3) } }
  hit(8.5, 1.1); chord(8.5, [-12, 0, 7, 16, 19], .42); for (const [n, g] of [[0, .05], [7, .045], [12, .04], [16, .035]]) pad(n, 8.5, 9.1, 12.7, g)
  rush(9.5, .3, .25)
  // three things on the shelf
  for (const [t, n] of [[9.5, 12], [10, 14], [10.5, 16]]) { hit(t, .85); chord(t, [n - 12, n, n + 4], .42); tek(t + .25, .24); tek(t + .375, .14); pluck(t + .25, note(n + 7), .34, .2) }
  // through it, into the light
  hit(11, .9); rush(12.35, 1.35, .42); for (let i = 0; i < 10; i++) tek(11.25 + i * .11 - i * i * .002, .08 + i * .02, i % 2 ? .3 : -.3)
  for (const [i, n] of [12, 16, 19, 24, 28].entries()) pluck(11.9 + i * .08, note(n), .36, -.3 + i * .15)
  return ac.startRendering()
}
