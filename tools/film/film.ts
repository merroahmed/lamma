import * as THREE from 'three'
import { drawType, loadType, TYPE } from './type'
import { loadPeople, type Dir, type Person } from './people'
import { buildKitchen, FRIDGE, INTO } from './kitchen'

/** 120 beats a minute: every cut lands on a beat, see CUT */
export const DURATION = 12.75, FPS = 30
export type Layout = 'wide' | 'tall'

/** Flat near-black with a thin warm edge: a silhouette with no readable face. */
function silhouette() {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    vertexShader: `#include <common>
#include <skinning_pars_vertex>
varying vec3 vN; varying vec3 vV;
void main(){
#include <beginnormal_vertex>
#include <skinbase_vertex>
#include <skinnormal_vertex>
vN=normalize(normalMatrix*objectNormal);
#include <begin_vertex>
#include <skinning_vertex>
#include <project_vertex>
vV=-mvPosition.xyz; }`,
    fragmentShader: `varying vec3 vN; varying vec3 vV; void main(){ vec3 n=normalize(vN); float f=pow(1.-abs(dot(n,normalize(vV))),5.); gl_FragColor=vec4(vec3(.0042,.0026,.0022)+vec3(.5,.27,.12)*f*(.25+.75*max(0.,n.y*.7+.3))*.34,0.); }`,
  })
}

export async function createFilm(canvas: HTMLCanvasElement, w: number, h: number, layout: Layout) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' })
  renderer.setSize(w, h, false)
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#1c1410')
  await loadType()
  scene.fog = new THREE.Fog('#c99a6a', 6, 26)
  const K = await buildKitchen(scene, renderer)
  // near-black cloth and skin: they stay silhouettes, only the window draws a rim on them
  const P = await loadPeople('/tools/film/assets/people/', silhouette())
  const { mother, girl, boy, small } = P
  for (const p of Object.values(P)) scene.add(p.root)
  const cam = new THREE.PerspectiveCamera(30, w / h, .02, 60)

  // ---- helpers
  const { clamp, lerp, degToRad } = THREE.MathUtils
  const at = (t: number, a: number, b: number) => clamp((t - a) / (b - a), 0, 1)
  const out = (t: number, a: number, b: number) => 1 - (1 - at(t, a, b)) ** 4
  const into = (t: number, a: number, b: number) => at(t, a, b) ** 3
  const io = (t: number, a: number, b: number) => { const k = at(t, a, b); return k < .5 ? 8 * k ** 4 : 1 - 8 * (1 - k) ** 4 }
  /** overshoots, then settles */
  const pop = (t: number, a: number, b: number) => { const k = at(t, a, b) - 1; return 1 + 2.9 * k ** 3 + 1.9 * k ** 2 }
  const rgb = (c: string) => { const n = parseInt(c.slice(1), 16); return [(n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255] as [number, number, number] }
  const wide = layout === 'wide'
  type V = [number, number, number]
  const mix = (a: V, b: V, k: number): V => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)]

  // ---- the actors
  const all = Object.values(P)
  for (const p of all) p.mesh.layers.set(1)
  const face = (p: Person, x: number, z: number, deg: number, y = 0) => { p.root.position.set(x, y, z); p.root.rotation.y = degToRad(deg) }
  const set = (d: Dir, x: number, y: number, z: number) => Object.assign(d, { x, y, z })
  const to = (d: Dir, v: V, k: number) => { d.x = lerp(d.x, v[0], k); d.y = lerp(d.y, v[1], k); d.z = lerp(d.z, v[2], k) }
  const stand = (p: Person) => {
    const q = p.pose; set(q.armL, .16, -1, .05); set(q.foreL, .08, -1, .22); set(q.armR, -.16, -1, .05); set(q.foreR, -.08, -1, .22)
    set(q.legL, .05, -1, 0); set(q.shinL, .02, -1, -.03); set(q.legR, -.05, -1, 0); set(q.shinR, -.02, -1, -.03)
    Object.assign(q, { lean: 0, twist: 0, headYaw: 0, headPitch: 0, headRoll: 0, phase: 0, stride: 0, grip: 0 })
  }
  const hip = Object.fromEntries(Object.entries(P).map(([n, p]) => [n, p.bones.upperlegL.getWorldPosition(new THREE.Vector3()).y])) as Record<keyof typeof P, number>
  const sit = (p: Person) => { const q = p.pose; set(q.legL, .16, -.12, 1); set(q.legR, -.16, -.12, 1); set(q.shinL, .04, -1, -.12); set(q.shinR, -.04, -1, -.2); set(q.armL, .3, -1, .5); set(q.foreL, -.35, .12, 1); set(q.armR, -.3, -1, .5); set(q.foreR, .35, .12, 1) }
  /** everyone in the kitchen, the way the family stands before anybody speaks */
  const family = () => {
    all.forEach(p => { stand(p); p.root.visible = true })
    face(mother, -.42, -1.02, 78); face(girl, 1.28, -1.2, 8, .74 - hip.girl + .05); face(boy, 2.52, -.55, -98, .6 - hip.boy + .06); face(small, .36, -.62, -72)
    sit(girl); sit(boy); girl.pose.headYaw = -42; boy.pose.lean = 8; small.pose.headPitch = -16; mother.pose.headPitch = 10; mother.pose.lean = 3
  }
  const alone = (p: Person, deg: number) => { all.forEach(q => { q.root.visible = q === p }); stand(p); face(p, 0, 0, deg) }
  const tall_ = (p: Person) => p.headHeight

  // ---- camera
  const C = { focus: 5, ap: .02, exp: 1, wash: 0 }
  const eye = new THREE.Vector3(), tgt = new THREE.Vector3(), right = new THREE.Vector3(), upv = new THREE.Vector3(), v = new THREE.Vector3()
  const look = (e: V, l: V, fov: number, focus?: number, ap = .02) => { eye.set(...e); tgt.set(...l); cam.fov = fov; C.focus = focus ?? eye.distanceTo(tgt); C.ap = ap }
  /** frames one figure on the bare stage; `span` is how many metres fit top to bottom */
  const portrait = (y: number, span: number, x = 0) => { const s = wide ? span : span * 1.58, d = 4, drop = wide ? 0 : span * .1; look([x, y - drop, d], [x, y - drop, 0], 2 * Math.atan(s / 2 / d) * 180 / Math.PI, d, 0) }
  const F = (x: number, y: number, z: number): V => [FRIDGE.x + x, y, FRIDGE.z + z]
  let door = 0, light = 0, white = 0

  type Shot = { from: number; stage?: string; play: (t: number) => void }
  const WHITE = '#f6f1ea', ORANGE = '#f47b35', TOMATO = '#d62828'
  const atFridge = (t: number) => {
    family(); face(mother, -.98, -1.42, 78 + 134.6); mother.pose.headPitch = 3; mother.pose.grip = 1
    face(small, .1, -.75, -80)
  }
  const shots: Shot[] = [
    // the lights slam on and we fall into the room
    { from: 0, play: t => {
      family(); C.exp = out(t, .08, .5)
      const k = out(t, .05, 1.1), d = t * .16
      look(mix(wide ? [1.5, 1.7, 7.4] : [.5, 1.6, 7.6], wide ? [.55, 1.36, 3.7] : [.25, 1.35, 4.6], k), [wide ? .75 : .2, 1.15 + (1 - k) * .3, -1], (wide ? 33 : 44) - d * 6, undefined, .03)
      eye.x -= d; to(mother.pose.armR, [-.25, -.9, .62], out(t, .3, .9)); to(mother.pose.foreR, [-.1, .28, 1], out(t, .3, .9))
    } },
    // the mother asks
    { from: 1.5, stage: WHITE, play: t => {
      const s = t - 1.5, h = tall_(mother); alone(mother, 66)
      to(mother.pose.armR, [-.35, -.75, .7], pop(s, .1, .6)); to(mother.pose.foreR, [-.3, .5, 1], pop(s, .15, .7)); to(mother.pose.armL, [.2, -.95, .3], out(s, .1, .7)); to(mother.pose.foreL, [0, .3, 1], out(s, .7, 1.2))
      mother.pose.lean = 6 * out(s, .1, .8); mother.pose.headPitch = 12 - 16 * out(s, 0, .5) + 8 * out(s, .9, 1.4); mother.pose.headRoll = 6 * out(s, .9, 1.4)
      const z = into(s, 2.02, 2.5); portrait(lerp(h * .8, h * .68, z), lerp(h * .66 - .035 * h * out(s, 0, .6) - s * .02, .035, z), lerp(.02, .045, z))
    } },
    // three answers, three colours
    { from: 4, stage: ORANGE, play: t => {
      const s = t - 4, h = tall_(small), u = pop(s, .03, .36); alone(small, -14)
      to(small.pose.armL, [.75, .8, .2], u); to(small.pose.foreL, [.35, 1, .1], u); to(small.pose.armR, [-.75, .8, .2], u); to(small.pose.foreR, [-.35, 1, .1], u)
      small.pose.headPitch = -14 * u; small.pose.headRoll = Math.sin(s * 13) * 5; small.root.position.y = Math.abs(Math.sin(s * 9.4)) * .09 * (1 - at(s, .7, 1))
      portrait(h * .8, h * lerp(1.35, 1.08, out(s, 0, .5)) - s * .03)
    } },
    { from: 5, stage: WHITE, play: t => {
      const s = t - 5, h = tall_(boy), u = pop(s, .05, .4); alone(boy, 16)
      to(boy.pose.armL, [.5, -.85, .25], u); to(boy.pose.foreL, [.95, .5, .35], u); to(boy.pose.armR, [-.5, -.85, .25], u); to(boy.pose.foreR, [-.95, .5, .35], u)
      boy.pose.headRoll = 17 * u; boy.pose.headYaw = -10; portrait(h * .78, h * (wide ? 1 : 1.2) * lerp(1.0, .78, out(s, 0, .5)) - s * .03)
    } },
    { from: 6, stage: TOMATO, play: t => {
      const s = t - 6, h = tall_(girl), u = pop(s, .03, .4); alone(girl, -20)
      to(girl.pose.armL, [.75, .1, .35], u); to(girl.pose.foreL, [.3 + Math.sin(s * 17) * .32, 1, .2], u); to(girl.pose.armR, [-.45, -.85, -.1], u); to(girl.pose.foreR, [.75, -.35, .35], u)
      girl.pose.headRoll = -9 * u + Math.sin(s * 9) * 3; portrait(h * .79, h * lerp(1.05, .82, out(s, 0, .5)) - s * .03, h * .02)
    } },
    // whip to the fridge, and in on the hand
    { from: 7, play: t => {
      const s = t - 7; atFridge(t); door = .06 * into(s, 1.25, 1.5)
      const w = io(s, .12, .62), p = io(s, .62, 1.45)
      const e = mix(mix([.5, 1.4, 3], [-.4, 1.38, wide ? 1.7 : 2.3], w), wide ? [-2.02, 1.26, -.72] : [-.95, 1.24, .3], p), l = mix(mix([1.4, 1.1, -.9], [-1.35, 1.2, -1.9], w), F(.42, 1.17, .13), p)
      look(e, l, lerp(wide ? 36 : 46, 30, p), undefined, lerp(.02, .012, p)); light = .4 * into(s, 1.35, 1.5)
    } },
    // the door flies open
    { from: 8.5, play: t => {
      const s = t - 8.5; atFridge(t); door = .06 + 1.9 * (1 - (1 - at(s, 0, .62)) ** 3); light = 1; mother.pose.grip = 1 - out(s, .05, .4)
      mother.root.position.set(lerp(-.98, -.55, out(s, 0, .7)), 0, lerp(-1.42, -1.05, out(s, 0, .7))); C.wash = .75 * (1 - out(s, .04, .4)) * at(s, 0, .06)
      const k = out(s, 0, 1); look(mix([-1.5, 1.0, 2.1], [-1.62, 1.2, wide ? 1.05 : 1.6], k), [FRIDGE.x + (wide ? .12 : .04), 1.12, FRIDGE.z], wide ? 38 : 48, undefined, .015)
    } },
    // what is in there
    ...([[9.5, F(-.29, 1.055, -.22), [.2, .03, .62]], [10, F(-.23, 1.46, -.24), [-.2, .13, .62]], [10.5, F(-.25, 1.17, -.42), [.12, .02, .8]]] as [number, V, V][]).map(([from, l, off], i): Shot => ({ from, play: t => {
      const s = t - from, k = out(s, 0, .4); atFridge(t); mother.root.visible = false; door = 1.96; light = 1
      const g = lerp(1.7, wide ? 1 : 1.25, k) - s * .1; look([l[0] + off[0] * (1.6 - k * .6 - s * .25), l[1] + off[1] * g, l[2] + off[2] * g], [l[0], l[1] + (i === 2 ? 0 : .02), l[2]], wide ? 26 : 34, off[2] * g, .012)
    } })),
    // and straight through, into the page
    { from: 11, play: t => {
      const s = t - 11; atFridge(t); mother.root.visible = false; door = 1.96; light = 1; white = into(s, .5, 1.4); C.wash = at(s, 1.12, 1.5) ** 1.5
      const k = at(s, -.1, 1.4) ** 2, e = new THREE.CatmullRomCurve3([[-1.3, 1.42, 1.9], [-1.62, 1.3, -.3], [FRIDGE.x, 1.225, FRIDGE.z - .05], [INTO.x, INTO.y - .01, INTO.z + .16]].map(p => new THREE.Vector3(...p as V)), false, 'centripetal').getPointAt(k)
      look([e.x, e.y, e.z], mix([FRIDGE.x + .06, 1.15, FRIDGE.z - .3], [FRIDGE.x, 1.215, FRIDGE.z - FRIDGE.d - .6], at(k, 0, .6)), (wide ? 34 : 44) + k * 16, Math.max(.3, e.z - (FRIDGE.z - .35)), .012)
    } },
  ]
  const shotAt = (t: number) => shots.findLast(s => t >= s.from - 1e-4) ?? shots[0]

  const shutter = .5 / FPS
  /** `shot` is fixed per frame, so motion blur never smears across a cut */
  function pose(t: number, shot: Shot) {
    t = Math.max(t, shot.from); C.exp = 1; C.wash = door = light = white = 0
    shot.play(t)
    K.door.rotation.y = -door; K.fridgeLight(light, white)
    scene.updateMatrixWorld(); K.handle.getWorldPosition(mother.reach)
    for (const p of all) if (p.root.visible) p.update(t)
    cam.updateProjectionMatrix()
  }

  // ---- accumulation: many jittered renders per frame give soft shadows, depth of field, motion blur and clean edges
  const hdr = (type: THREE.TextureDataType) => new THREE.WebGLRenderTarget(w, h, { type, depthBuffer: true })
  const one = hdr(THREE.HalfFloatType), acc = [hdr(THREE.FloatType), hdr(THREE.FloatType)]
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false
  const qs = new THREE.Scene(); qs.add(quad); const qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const vs = 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }'
  const addM = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { a: { value: null }, b: { value: null } }, vertexShader: vs, fragmentShader: 'uniform sampler2D a,b; varying vec2 u; void main(){ gl_FragColor=texture2D(a,u)+min(texture2D(b,u),vec4(12.)); }' })
  const blurRT = [0, 1].map(() => new THREE.WebGLRenderTarget(w >> 2, h >> 2, { type: THREE.HalfFloatType }))
  const blurM = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { a: { value: null }, d: { value: new THREE.Vector2() }, k: { value: 1 }, th: { value: 0 } }, vertexShader: vs, fragmentShader: 'uniform sampler2D a; uniform vec2 d; uniform float k,th; varying vec2 u; void main(){ vec3 s=vec3(0.); float w=0.; for(int i=-14;i<=14;i++){ float g=exp(-float(i*i)/70.); vec3 c=texture2D(a,u+d*float(i)).rgb*k; float l=max(max(c.r,c.g),max(c.b,.0001)); s+=c*max(0.,l-th)/l*g; w+=g; } gl_FragColor=vec4(s/w,1.); }' })
  const typeC = Object.assign(document.createElement('canvas'), { width: w, height: h }), typeT = new THREE.CanvasTexture(typeC); typeT.minFilter = THREE.LinearFilter; typeT.generateMipmaps = false
  const finM = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { ty: { value: typeT }, stage: { value: new THREE.Vector4() }, tout: { value: new THREE.Vector3() }, tin: { value: new THREE.Vector3() }, tacc: { value: new THREE.Vector3() }, a: { value: null }, g: { value: null }, k: { value: 1 }, e: { value: 1 }, wash: { value: 0 }, t: { value: 0 }, asp: { value: w / h } }, vertexShader: vs, fragmentShader: `
    uniform sampler2D a,g,ty; uniform vec4 stage; uniform vec3 tout,tin,tacc; uniform float k,e,wash,t,asp; varying vec2 u;
    vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
    float n(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233))+t*7.13)*43758.5453); }
    void main(){
      vec3 c=texture2D(a,u).rgb*k + texture2D(g,u).rgb*.4;
      c*=e; c=aces(c*.92);
      c=pow(c,vec3(1./2.2));
      float l=dot(c,vec3(.3,.59,.11));
      c=mix(vec3(l),c,1.06); c+=vec3(.012,.006,.0)*(1.-l);
      float al=texture2D(a,u).a*k, fig=clamp(1.-al,0.,1.);
      vec2 q=(u-.5)*vec2(min(asp,1.),1.); vec2 r=(u-vec2(.5,.56))*vec2(asp,1.);
      vec3 bg=stage.rgb*mix(1.06,.66,smoothstep(.12,1.05,length(r))); bg=mix(bg,vec3(1.),.22*exp(-dot(r,r)*5.));
      c=mix(c,mix(bg,c,fig),stage.a);
      c*=1.-dot(q,q)*.55*(1.-wash)*(1.-stage.a);
      c+=(n(gl_FragCoord.xy)-.5)*.01*(1.-wash);
      vec3 w=texture2D(ty,u).rgb; c=mix(c,mix(tout,tin,fig),w.r); c=mix(c,tacc,w.g);
      c=mix(c,vec3(1.),smoothstep(0.,1.,wash)); gl_FragColor=vec4(c,1.); }` })
  const pass = (m: THREE.Material, to: THREE.WebGLRenderTarget | null) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(qs, qc) }
  const halton = (i: number, b: number) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b) } return r }
  renderer.toneMapping = THREE.NoToneMapping
  const sunBase = new THREE.Vector3(1.75, 4.1, -6.2)

  function render(t: number, samples = 24, type = true) {
    for (const r of acc) { renderer.setRenderTarget(r); renderer.setClearColor(0, 0); renderer.clear() }
    let k = 0; const now = shotAt(t), stage = now.stage
    renderer.shadowMap.autoUpdate = !stage; scene.background = null
    if (stage) cam.layers.set(1); else cam.layers.enableAll()
    for (let i = 0; i < samples; i++) {
      pose(t + (halton(i + 1, 7) - .5) * shutter, now)
      const a = halton(i + 1, 2) * Math.PI * 2, q = Math.sqrt(halton(i + 1, 3)), b = halton(i + 1, 5) * Math.PI * 2, s = Math.sqrt(halton(i + 1, 11))
      cam.position.copy(eye); cam.lookAt(tgt); cam.updateMatrixWorld()
      right.setFromMatrixColumn(cam.matrixWorld, 0); upv.setFromMatrixColumn(cam.matrixWorld, 1)
      const f = C.focus, ap = C.ap, ox = Math.cos(a) * q * ap, oy = Math.sin(a) * q * ap
      cam.position.addScaledVector(right, ox).addScaledVector(upv, oy)
      // shift the frustum so the focal plane stays put while the lens moves
      const hh = Math.tan(cam.fov * Math.PI / 360) * f, hw = hh * cam.aspect
      cam.setViewOffset(w, h, halton(i + 1, 13) - .5 - ox / hw * w / 2, halton(i + 1, 17) - .5 + oy / hh * h / 2, w, h)
      K.sun.position.copy(sunBase).add(v.set(Math.cos(b) * s * .16, Math.sin(b) * s * .16, 0))
      K.lamp2.position.set(FRIDGE.x + Math.cos(b) * s * .2, 1.4 + Math.sin(b) * s * .35, FRIDGE.z - .45)
      renderer.setRenderTarget(one); renderer.setClearColor(stage ? 0 : '#1c1410', 1); renderer.clear(); renderer.render(scene, cam)
      addM.uniforms.a.value = acc[k].texture; addM.uniforms.b.value = one.texture; pass(addM, acc[1 - k]); k = 1 - k
    }
    cam.clearViewOffset()
    blurM.uniforms.a.value = acc[k].texture; blurM.uniforms.k.value = 1 / samples; blurM.uniforms.th.value = .95; blurM.uniforms.d.value.set(3 / w, 0); pass(blurM, blurRT[0])
    blurM.uniforms.a.value = blurRT[0].texture; blurM.uniforms.k.value = 1; blurM.uniforms.th.value = 0; blurM.uniforms.d.value.set(0, 3 / h); pass(blurM, blurRT[1])
    Object.assign(finM.uniforms.a, { value: acc[k].texture }); finM.uniforms.g.value = blurRT[1].texture; finM.uniforms.k.value = 1 / samples; finM.uniforms.e.value = C.exp * 1.28; const st = finM.uniforms.stage.value as THREE.Vector4; if (stage) { const q = rgb(stage); st.set(q[0], q[1], q[2], 1) } else st.set(0, 0, 0, 0)
    const line = type ? drawType(typeC, t, layout, shutter) : (typeC.getContext('2d')!.fillRect(0, 0, w, h), TYPE[0]); typeT.needsUpdate = true
    finM.uniforms.tout.value.set(...rgb(line.out)); finM.uniforms.tin.value.set(...rgb(line.over)); finM.uniforms.tacc.value.set(...rgb(line.accent)); finM.uniforms.wash.value = C.wash; finM.uniforms.t.value = Math.floor(t * FPS) % 97
    pass(finM, null)
  }
  /** Renders one half of a fridge shelf on its own, transparent, for the page the film opens into. */
  function shelf(row: number, side: -1 | 1, cw: number, ch: number) {
    const s = new THREE.Scene(); s.environment = scene.environment; s.environmentIntensity = 1.5
    const y = FRIDGE.shelf[row], g = new THREE.Group(); s.add(g)
    for (const o of K.food) if (Math.abs(o.position.y - y) < .13 && o.position.y > y - .01 && Math.sign(o.position.x || -1) === side) g.add(o.clone())
    const L = new THREE.DirectionalLight('#fff4e6', 2.6); L.position.set(.5, 2.2, 1.6); L.castShadow = true; L.shadow.mapSize.set(2048, 2048); L.shadow.radius = 6; L.shadow.normalBias = .004
    Object.assign(L.shadow.camera, { left: -.5, right: .5, top: .5, bottom: -.5, near: .1, far: 6 }); L.target.position.set(side * .2, y, -.3); s.add(L, L.target)
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1), new THREE.ShadowMaterial({ opacity: .16, color: '#40291c' })); pl.rotation.x = -Math.PI / 2; pl.position.set(0, y, -.3); pl.receiveShadow = true; s.add(pl)
    const r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }); r.setClearColor(0, 0); r.setSize(cw, ch, false); r.shadowMap.enabled = true; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05
    s.environment = null
    const env = new THREE.Scene(); env.background = new THREE.Color('#e9e6e2'); const b = new THREE.Mesh(new THREE.BoxGeometry(4, .1, 4), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 3, 2.9) })); b.position.y = 3; env.add(b)
    s.environment = new THREE.PMREMGenerator(r).fromScene(env, .02).texture; s.environmentIntensity = .5
    const c = new THREE.PerspectiveCamera(14, cw / ch, .1, 20), W2 = .5, dist = (W2 / 2) / Math.tan(7 * Math.PI / 180) * ch / cw
    c.position.set(side * .215, y + .17, dist - .2); c.lookAt(side * .215, y + W2 * ch / cw / 2 - .025, -.25)
    r.render(s, c); const d = r.domElement.toDataURL('image/png'); r.dispose(); return d
  }
  return { render, shelf, renderer }
}
