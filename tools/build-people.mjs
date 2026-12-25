// Builds the family of silhouettes for the intro from the CC0 MakeHuman base mesh.
// usage: node build-people.mjs <folder with base.obj, *.target, default.mhskel, default_weights.mhw>
import fs from 'node:fs'
const src = process.argv[2]
const out = new URL('./film/assets/people/', import.meta.url)
fs.mkdirSync(out, { recursive: true })
const V = [], groups = {}
let g = ''
for (const l of fs.readFileSync(src + '/base.obj', 'utf8').split('\n')) {
  const p = l.trim().split(/\s+/)
  if (p[0] === 'v') V.push([+p[1], +p[2], +p[3]])
  else if (p[0] === 'g') { g = p[1]; groups[g] ??= [] }
  else if (p[0] === 'f') groups[g].push(p.slice(1).map(x => parseInt(x) - 1))
}
const target = f => fs.readFileSync(`${src}/${f}.target`, 'utf8').split('\n').filter(l => l && l[0] !== '#').map(l => l.trim().split(/\s+/).map(Number))
const T = { mom: target('caucasian-female-young'), girl: target('caucasian-female-child'), boy: target('caucasian-male-child'), baby: target('caucasian-male-baby') }
const skel = JSON.parse(fs.readFileSync(src + '/default.mhskel'))
const W = JSON.parse(fs.readFileSync(src + '/default_weights.mhw')).weights
const KEEP = ['root', 'spine05', 'spine04', 'spine03', 'spine02', 'spine01', 'neck01', 'head']
for (const s of ['L', 'R']) KEEP.push('clavicle.' + s, 'upperarm01.' + s, 'lowerarm01.' + s, 'wrist.' + s, 'upperleg01.' + s, 'lowerleg01.' + s, 'foot.' + s)
const up = b => { while (b && !KEEP.includes(b)) b = skel.bones[b]?.parent; return b || 'root' }
const vw = V.map(() => ({}))
for (const [b, arr] of Object.entries(W)) { const k = KEEP.indexOf(up(b)); for (const [v, w] of arr) vw[v][k] = (vw[v][k] || 0) + w }

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], len = a => Math.hypot(...a)
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

function build(name, mix, opt) {
  const P = V.map(v => [...v])
  for (const [t, k] of mix) for (const [i, x, y, z] of T[t]) { P[i][0] += x * k; P[i][1] += y * k; P[i][2] += z * k }
  const joint = n => { const a = skel.joints[n]; const s = [0, 0, 0]; for (const i of a) for (let k = 0; k < 3; k++) s[k] += P[i][k] / a.length; return s }
  const heads = KEEP.map(b => joint(skel.bones[b].head))
  const at = b => heads[KEEP.indexOf(b)]
  const pos = [], wt = [], idx = []
  const proj = (p, a, b) => { const d = sub(b, a); return dot(sub(p, a), d) / dot(d, d) }
  const add = (faces, fn, smooth = 0, wfn) => {
    const map = new Map(), verts = []
    for (const f of faces) for (const i of f) if (!map.has(i)) { map.set(i, verts.length); verts.push(i) }
    const N = verts.map(() => [0, 0, 0]), nb = verts.map(() => new Set())
    let p = verts.map(i => [...P[i]])
    for (const f of faces) {
      const q = f.map(i => map.get(i)), n = cross(sub(p[q[1]], p[q[0]]), sub(p[q[2]], p[q[0]]))
      q.forEach((a, k) => { for (let c = 0; c < 3; c++) N[a][c] += n[c]; nb[a].add(q[(k + 1) % q.length]); nb[q[(k + 1) % q.length]].add(a) })
    }
    N.forEach(n => { const l = len(n) || 1; for (let c = 0; c < 3; c++) n[c] /= l })
    if (fn) p = p.map((v, k) => fn(v, N[k], verts[k]))
    for (let s = 0; s < smooth; s++) p = p.map((v, k) => { const m = [0, 0, 0]; for (const j of nb[k]) for (let c = 0; c < 3; c++) m[c] += p[j][c] / nb[k].size; return v.map((x, c) => x * .45 + m[c] * .55) })
    const base = pos.length
    p.forEach((v, k) => { pos.push(v); wt.push(wfn ? wfn(v) : vw[verts[k]]) })
    for (const f of faces) { const q = f.map(i => base + map.get(i)); idx.push(q[0], q[1], q[2]); if (q[3] !== undefined) idx.push(q[0], q[2], q[3]) }
  }
  const S = len(sub(at('head'), at('root'))) / 6.2
  const headC = at('head')
  // body: only what clothing leaves uncovered (head, neck, forearms, lower legs)
  const tights = groups['helper-tights']
  const armT = p => { const s = p[0] > 0 ? 'L' : 'R'; return proj(p, at('upperarm01.' + s), at('lowerarm01.' + s)) }
  const share = (i, re) => Object.entries(vw[i]).reduce((a, [k, w]) => a + (re.test(KEEP[k]) ? w : 0), 0)
  const isArm = i => share(i, /arm|wrist/) > .45
  const isLeg = i => share(i, /leg|foot/) > .45
  const knee = at('lowerleg01.L')[1], ankle = at('foot.L')[1], hip = at('upperleg01.L')[1], waist = at('spine04')[1], neckY = at('neck01')[1]
  const legEnd = opt.skirt ? knee + 1.5 : knee + (ankle - knee) * opt.leg
  add(groups.body.filter(f => f.every(i => {
    const p = P[i]
    if ((p[1] > headC[1] - .3 * S || (p[1] > neckY - .5 * S && Math.abs(p[0]) < .75 * S))) return true
    if (isArm(i)) return armT(p) > opt.sleeve - .35
    return isLeg(i) && p[1] < legEnd + .5
  })))
  const flare = (p, n, o) => { const l = Math.hypot(n[0], n[2]) || 1; return [p[0] + n[0] / l * o, p[1], p[2] + n[2] / l * o] }
  // top
  add(tights.filter(f => f.every(i => { const p = P[i]; if (isArm(i)) return armT(p) < opt.sleeve; return p[1] < neckY + .22 * S && p[1] > hip - opt.hem * S })),
    (p, n, i) => isArm(i) ? p.map((x, c) => x + n[c] * (.05 + .3 * Math.max(0, armT(p)) * opt.loose) * S) : flare(p, n, (.05 + .35 * opt.loose * Math.min(1, Math.max(0, (neckY - p[1]) / (neckY - hip)))) * S), 5)
  if (opt.skirt) {
    const y0 = waist, y1 = knee + (ankle - knee) * opt.skirt
    add(groups['helper-skirt'], (p, n) => { const t = Math.max(0, (y0 - p[1]) / (y0 - ankle)); const y = y0 - (y0 - p[1]) * ((y0 - y1) / (y0 - ankle)); return [p[0] * (1.02 + t * opt.flare), y, p[2] * (1.02 + t * opt.flare)] }, 2)
  } else add(tights.filter(f => f.every(i => !isArm(i) && P[i][1] < waist + .3 && P[i][1] > legEnd)),
    (p, n) => { const t = Math.min(1, Math.max(0, (hip - p[1]) / (hip - legEnd))); return flare(p, n, (.16 + .28 * t) * S) }, 4)
  // hair: scalp shell plus a tied tail / bun where asked
  const R = 1
  const top = Math.max(...groups.body.flat().map(i => P[i][1])), hs = (top - headC[1])
  const cy = headC[1] + hs * .52
  const front = Math.max(...groups.body.flat().filter(i => Math.abs(P[i][1] - (headC[1] + hs * .8)) < .15).map(i => P[i][2]))
  const skullZ = front - hs * .62
  const hairline = p => (p[2] - skullZ) / hs * 0.95 + .28
  add(groups.body.filter(f => f.every(i => { const p = P[i]; return p[1] > headC[1] - hs * .02 && (p[1] - headC[1]) / hs > hairline(p) && Math.abs(p[0]) < hs })),
    (p, n) => { const j = opt.messy ? Math.sin(p[0] * 9 + p[2] * 7) * .05 + Math.sin(p[2] * 13) * .04 : 0; return p.map((x, c) => x + n[c] * (opt.hair + j) * hs) }, 1, () => ({ [KEEP.indexOf('head')]: 1 }))
  const blob = (c, r, fn = v => v) => {
    const base = pos.length, A = 20, B = 14
    for (let j = 0; j <= B; j++) for (let i = 0; i <= A; i++) { const a = i / A * 2 * Math.PI, b = j / B * Math.PI; pos.push(fn([c[0] + r[0] * Math.sin(b) * Math.cos(a), c[1] + r[1] * Math.cos(b), c[2] + r[2] * Math.sin(b) * Math.sin(a)], j / B)); wt.push({ [KEEP.indexOf('head')]: 1 }) }
    for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) { const a = base + j * (A + 1) + i; idx.push(a, a + 1, a + A + 1, a + 1, a + A + 2, a + A + 1) }
  }
  if (opt.bun) blob([0, headC[1] + hs * .72, skullZ - hs * .72], [hs * .27, hs * .25, hs * .24])
  if (opt.tail) for (const s of opt.tail === 2 ? [-1, 1] : [0]) blob([s * hs * .42, headC[1] + hs * .28, skullZ - hs * .3], [hs * .19, hs * .5, hs * .2], (v, t) => [v[0] + s * Math.sin(t * 2.6) * hs * .2, v[1], v[2] - Math.sin(t * 2.2) * hs * .25])
  const minY = Math.min(...pos.map(p => p[1])), h = top - minY, k = opt.height / h
  const q = p => [p[0] * k, (p[1] - minY) * k, p[2] * k]
  const n = pos.length, SC = 16000
  const bp = new Int16Array(n * 3), bi = new Uint8Array(n * 4), bw = new Uint8Array(n * 4)
  pos.forEach((p, i) => {
    q(p).forEach((x, c) => bp[i * 3 + c] = Math.round(x * SC))
    const e = Object.entries(wt[i]).sort((a, b) => b[1] - a[1]).slice(0, 4), s = e.reduce((a, x) => a + x[1], 0) || 1
    if (!e.length) e.push([0, 1])
    let rest = 255
    e.forEach(([b, w], j) => { const v = Math.round(w / s * 255); bi[i * 4 + j] = +b; bw[i * 4 + j] = v; rest -= v }); bw[i * 4] += rest
  })
  const pad = b => Buffer.concat([b, Buffer.alloc((4 - b.length % 4) % 4)])
  const buf = a => Buffer.from(a.buffer, a.byteOffset, a.byteLength)
  const ix = new Uint16Array(idx)
  const parents = KEEP.map(b => KEEP.indexOf(b === 'root' ? '' : up(skel.bones[b].parent)))
  fs.writeFileSync(new URL(name + '.bin', out), Buffer.concat([pad(buf(bp)), buf(bi), buf(bw), pad(buf(ix))]))
  console.log(name, n, idx.length / 3, 'tris', opt.height)
  return { name, verts: n, indices: idx.length, scale: 1 / SC, height: opt.height, bones: KEEP.map((b, i) => ({ name: b.replace('01.', '').replace('.', ''), parent: parents[i], head: q(heads[i]).map(x => +x.toFixed(4)) })) }
}
const meta = [
  build('mother', [['mom', 1]], { height: 1.66, sleeve: .95, leg: 1, hem: .3, loose: .12, skirt: .62, flare: .12, hair: .05, bun: true }),
  build('girl', [['girl', 1]], { height: 1.24, sleeve: .55, leg: 1, hem: .4, loose: .5, skirt: .1, flare: .35, hair: .06, tail: 2 }),
  build('boy', [['boy', 1]], { height: 1.36, sleeve: .72, leg: .95, hem: .9, loose: .8, hair: .08, messy: true }),
  build('small', [['boy', .62], ['baby', .38]], { height: 1.02, sleeve: .75, leg: .15, hem: .8, loose: .8, hair: .07, messy: true }),
]
fs.writeFileSync(new URL('people.json', out), JSON.stringify(meta))
