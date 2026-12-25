import * as THREE from 'three'
import gsap from 'gsap'
import { loadPeople, type Dir, type Person } from './people'
import { buildKitchen, FRIDGE, INTO } from './kitchen'

export const DURATION = 26.5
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
    fragmentShader: `varying vec3 vN; varying vec3 vV; void main(){ vec3 n=normalize(vN); float f=pow(1.-abs(dot(n,normalize(vV))),5.); gl_FragColor=vec4(vec3(.0042,.0026,.0022)+vec3(.5,.27,.12)*f*(.25+.75*max(0.,n.y*.7+.3))*.34,1.); }`,
  })
}

export async function createFilm(canvas: HTMLCanvasElement, w: number, h: number, layout: Layout) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' })
  renderer.setSize(w, h, false)
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#1c1410')
  scene.fog = new THREE.Fog('#c99a6a', 6, 26)
  const K = await buildKitchen(scene, renderer)
  // near-black cloth and skin: they stay silhouettes, only the window draws a rim on them
  const P = await loadPeople('/tools/film/assets/people/', silhouette())
  const { mother, girl, boy, small } = P
  for (const p of Object.values(P)) scene.add(p.root)
  const cam = new THREE.PerspectiveCamera(30, w / h, .02, 60)

  // ---- staging
  const face = (p: Person, x: number, z: number, deg: number, y = 0) => { p.root.position.set(x, y, z); p.root.rotation.y = deg * Math.PI / 180 }
  face(mother, -.42, -1.02, 78)
  face(girl, 1.28, -1.2, 8, .74 - girl.bones.upperlegL.getWorldPosition(new THREE.Vector3()).y + .05)
  face(boy, 2.52, -.55, -98, .6 - boy.bones.upperlegL.getWorldPosition(new THREE.Vector3()).y + .06)
  face(small, .36, -.62, -72)
  const set = (d: Dir, x: number, y: number, z: number) => Object.assign(d, { x, y, z })
  const sit = (p: Person) => { const q = p.pose; set(q.legL, .16, -.12, 1); set(q.legR, -.16, -.12, 1); set(q.shinL, .04, -1, -.12); set(q.shinR, -.04, -1, -.2) }
  sit(girl); sit(boy)
  // elbows on the counter
  set(girl.pose.armL, .3, -1, .5); set(girl.pose.foreL, -.35, .12, 1); set(girl.pose.armR, -.3, -1, .5); set(girl.pose.foreR, .35, .12, 1)
  set(boy.pose.armL, .2, -1, .45); set(boy.pose.foreL, -.2, .2, 1); set(boy.pose.armR, -.25, -1, .5); set(boy.pose.foreR, .35, .3, 1)
  set(mother.pose.armL, .3, -1, .12); set(mother.pose.foreL, -.5, -.25, .8)
  set(mother.pose.armR, -.2, -1, .06); set(mother.pose.foreR, .1, -1, .35)
  girl.pose.headPitch = -4; girl.pose.headYaw = -42; boy.pose.lean = 8; small.pose.headPitch = -16; mother.pose.headPitch = 10; mother.pose.lean = 3

  // ---- camera, expressed as eye / look-at / lens. Tall frames need their own staging.
  const wide = layout === 'wide'
  const C = { ex: .95, ey: 1.5, ez: 5.6, tx: .62, ty: 1.18, tz: -1.2, fov: wide ? 33 : 47, focus: 5.6, ap: .02, exp: 0, door: 0, light: 0, white: 0, wash: 0 }
  const shot = (o: Partial<typeof C>, tallO: Partial<typeof C> = {}) => ({ ...o, ...(wide ? {} : tallO) })
  if (!wide) Object.assign(C, { ex: .6, tx: .35 })

  const tl = gsap.timeline({ paused: true })
  const E = 'sine.inOut'
  // 1. the kitchen wakes up; one long push in
  tl.to(C, { exp: 1, duration: 2.6, ease: 'power1.out' }, .3)
  tl.to(C, { ...shot({ ex: .12, ey: 1.42, ez: 3.05, tx: -.02, ty: 1.2, tz: -1 }, { ex: .1, ez: 3.5, tx: .0, ty: 1.12 }), focus: 4.1, duration: 7.2, ease: E }, 0)
  // mother asks, an open hand toward them
  tl.to(mother.pose.armR, { x: -.25, y: -.9, z: .62, duration: .9, ease: 'power2.inOut' }, 3.3)
  tl.to(mother.pose.foreR, { x: -.1, y: .28, z: 1, duration: .9, ease: 'power2.inOut' }, 3.4)
  tl.to(mother.pose, { lean: 9, headPitch: 15, headRoll: 7, duration: 1.1, ease: E }, 3.3)
  tl.to(mother.pose.foreR, { x: -.35, y: .1, z: 1, duration: .7, ease: E, repeat: 1, yoyo: true }, 4.7)
  tl.to(mother.pose.armR, { x: -.22, y: -1, z: .15, duration: 1.1, ease: E }, 6.6); tl.to(mother.pose.foreR, { x: .5, y: -.3, z: .8, duration: 1.1, ease: E }, 6.6)
  tl.to(mother.pose, { lean: 3, headRoll: 0, headPitch: 10, duration: 1.2, ease: E }, 6.7)
  // 2. the children answer; the camera slides along the counter
  tl.to(C, { ...shot({ ex: 1.72, ey: 1.3, ez: 2.75, tx: 1.38, ty: 1.08, tz: -.8 }, { ex: 1.45, ez: 4.5, tx: 1.42, ty: 1.02 }), focus: 3.7, duration: 4.6, ease: E }, 6.9)
  // small one: throws both arms up — "anything, mama!"
  tl.to(small.pose, { headPitch: -26, lean: -5, duration: .35, ease: 'power2.out' }, 7.9)
  tl.to(small.pose.armL, { x: .55, y: .75, z: .35, duration: .4, ease: 'back.out(1.6)' }, 7.95); tl.to(small.pose.foreL, { x: .3, y: 1, z: .1, duration: .42, ease: 'back.out(1.6)' }, 7.95)
  tl.to(small.pose.armR, { x: -.55, y: .75, z: .35, duration: .4, ease: 'back.out(1.6)' }, 8.0); tl.to(small.pose.foreR, { x: -.3, y: 1, z: .1, duration: .42, ease: 'back.out(1.6)' }, 8.0)
  tl.to(small.root.position, { y: .1, duration: .2, ease: 'power2.out', yoyo: true, repeat: 3 }, 8.05)
  tl.to([small.pose.armL, small.pose.armR], { y: -1, z: .1, x: (i: number) => i ? -.2 : .2, duration: .7, ease: E }, 9.4); tl.to([small.pose.foreL, small.pose.foreR], { y: -1, z: .3, x: 0, duration: .7, ease: E }, 9.4)
  tl.to(small.pose, { headPitch: -14, lean: 0, duration: .8, ease: E }, 9.4)
  // the boy shrugs — "don't know"
  tl.to(boy.pose.armL, { x: .5, y: -.85, z: .4, duration: .45, ease: 'power2.out' }, 9.9); tl.to(boy.pose.foreL, { x: .7, y: .55, z: .5, duration: .45, ease: 'power2.out' }, 9.9)
  tl.to(boy.pose.armR, { x: -.5, y: -.85, z: .4, duration: .45, ease: 'power2.out' }, 9.95); tl.to(boy.pose.foreR, { x: -.7, y: .55, z: .5, duration: .45, ease: 'power2.out' }, 9.95)
  tl.to(boy.pose, { headRoll: 15, lean: 1, headPitch: -5, duration: .5, ease: 'power2.out' }, 9.9)
  tl.to(boy.pose, { headRoll: 0, lean: 10, headPitch: 4, duration: 1, ease: E }, 11.4)
  tl.to(boy.pose.armL, { x: .2, y: -1, z: .45, duration: .9, ease: E }, 11.3); tl.to(boy.pose.foreL, { x: -.2, y: .2, z: 1, duration: .9, ease: E }, 11.3)
  tl.to(boy.pose.armR, { x: -.25, y: -1, z: .5, duration: .9, ease: E }, 11.3); tl.to(boy.pose.foreR, { x: .35, y: .3, z: 1, duration: .9, ease: E }, 11.3)
  // the girl leans in, one hand waving — "make anything nice!"
  tl.to(girl.pose, { lean: 9, headRoll: -9, headPitch: -8, duration: .6, ease: 'power2.out' }, 11.6)
  tl.to(girl.pose.armL, { x: .55, y: -.2, z: .6, duration: .5, ease: 'back.out(1.4)' }, 11.65); tl.to(girl.pose.foreL, { x: .35, y: 1, z: .25, duration: .5, ease: 'back.out(1.4)' }, 11.65)
  tl.to(girl.pose.foreL, { x: -.05, duration: .22, ease: E, yoyo: true, repeat: 5 }, 12.15)
  tl.to(girl.pose, { lean: 2, headRoll: 0, duration: 1, ease: E }, 13.7)
  tl.to(girl.pose.armL, { x: .3, y: -1, z: .5, duration: .9, ease: E }, 13.7); tl.to(girl.pose.foreL, { x: -.35, y: .12, z: 1, duration: .9, ease: E }, 13.7)
  // 3. mother shakes her head, turns to the fridge and walks over
  tl.to(mother.pose, { headYaw: 14, duration: .3, ease: E, yoyo: true, repeat: 3 }, 12.6)
  tl.to(C, { ...shot({ ex: -.35, ey: 1.42, ez: 2.2, tx: -1.25, ty: 1.16, tz: -1.6 }, { ex: -.7, ez: 2.75, tx: -1.35 }), focus: 3.7, duration: 4.4, ease: E }, 13.1)
  tl.to(mother.pose, { headYaw: 45, duration: .6, ease: E }, 14)
  tl.to(mother.root.rotation, { y: '+=2.35', duration: 1.7, ease: 'power1.inOut' }, 14.2)
  tl.to(mother.pose, { headYaw: 0, headPitch: 3, duration: .9, ease: E }, 14.9)
  tl.to(mother.root.position, { x: -.98, z: -1.42, duration: 2, ease: 'power1.inOut' }, 14.5)
  tl.to(mother.pose, { phase: Math.PI * 4, duration: 2, ease: 'none' }, 14.5)
  tl.to(mother.pose, { stride: .3, duration: .5, ease: E }, 14.5); tl.to(mother.pose, { stride: 0, duration: .5, ease: E }, 16.05)
  tl.to(mother.pose, { grip: 1, duration: .75, ease: 'power2.inOut' }, 16.0)
  // door: a small tug, then it swings and the light comes out
  tl.to(C, { door: .1, duration: .3, ease: 'power2.in' }, 16.9); tl.to(C, { door: 1.92, duration: 2.1, ease: 'power2.inOut' }, 17.15)
  tl.to(C, { light: 1, duration: .5, ease: 'power2.out' }, 16.98)
  tl.to(mother.pose, { grip: 0, duration: .7, ease: E }, 18.0)
  tl.to(mother.root.position, { x: -.72, z: -1.22, duration: 1.7, ease: E }, 17.5); tl.to(mother.root.rotation, { y: '+=.3', duration: 1.6, ease: E }, 17.5)
  tl.to(mother.pose, { headPitch: 8, headYaw: 6, duration: 1.4, ease: E }, 18)
  tl.to(mother.pose.armR, { x: -.2, y: -1, z: .1, duration: .1 }, 16)
  tl.to(mother.pose.foreR, { x: .1, y: -1, z: .3, duration: .1 }, 16)
  // 4. past her shoulder, over the shelf, into the light
  const p0 = { u: 0 }
  tl.to(p0, { u: 1, duration: 8.6, ease: 'sine.inOut', onUpdate: () => { path = p0.u } }, 17.5)
  tl.to(C, { white: 1, duration: 2.6, ease: 'power2.in' }, 23)
  tl.to(C, { wash: 1, duration: 1.3, ease: 'power1.in' }, 24.8)

  let path = 0
  const eyeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(), new THREE.Vector3(wide ? -1.3 : -1.55, 1.36, .75), new THREE.Vector3(-1.72, 1.27, -.7), new THREE.Vector3(FRIDGE.x, 1.225, FRIDGE.z - .05), INTO.clone().add(new THREE.Vector3(0, -.01, .16)),
  ], false, 'centripetal')

  const shutter = .5 / 24
  const v = new THREE.Vector3(), tgt = new THREE.Vector3(), eye = new THREE.Vector3(), right = new THREE.Vector3(), upv = new THREE.Vector3()
  function pose(t: number) {
    path = 0; tl.time(Math.min(t, DURATION - .001)); path = p0.u
    K.door.rotation.y = -C.door
    K.fridgeLight(C.light, C.white)
    K.dust.position.set(Math.sin(t * .12) * .15, Math.sin(t * .2) * .05, t * .012)
    scene.updateMatrixWorld()
    K.handle.getWorldPosition(mother.reach)
    for (const p of Object.values(P)) p.update(t)
    // hand-held breath, fading out as we cross the threshold
    const hh = 1 - path
    eye.set(C.ex + Math.sin(t * .83) * .012 * hh, C.ey + Math.sin(t * 1.13 + 1) * .009 * hh, C.ez)
    tgt.set(C.tx, C.ty + Math.sin(t * .9) * .006 * hh, C.tz)
    if (path > 0) { eyeCurve.points[0].copy(eye); eyeCurve.updateArcLengths(); eyeCurve.getPointAt(path, eye); const k = Math.min(1, path * 1.7), s = k * k * (3 - 2 * k); tgt.lerp(v.set(FRIDGE.x, 1.215, FRIDGE.z - FRIDGE.d - .6), s) }
    cam.fov = C.fov + path * (wide ? 12 : 8); cam.updateProjectionMatrix()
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
  const finM = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { a: { value: null }, g: { value: null }, k: { value: 1 }, e: { value: 1 }, wash: { value: 0 }, t: { value: 0 }, asp: { value: w / h } }, vertexShader: vs, fragmentShader: `
    uniform sampler2D a,g; uniform float k,e,wash,t,asp; varying vec2 u;
    vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
    float n(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233))+t*7.13)*43758.5453); }
    void main(){
      vec3 c=texture2D(a,u).rgb*k + texture2D(g,u).rgb*.4;
      c*=e; c=aces(c*.92);
      c=pow(c,vec3(1./2.2));
      float l=dot(c,vec3(.3,.59,.11));
      c=mix(vec3(l),c,1.06); c+=vec3(.012,.006,.0)*(1.-l);
      vec2 q=(u-.5)*vec2(min(asp,1.),1.); c*=1.-dot(q,q)*.55*(1.-wash);
      c+=(n(gl_FragCoord.xy)-.5)*.01*(1.-wash);
      c=mix(c,vec3(1.),smoothstep(0.,1.,wash)); gl_FragColor=vec4(c,1.); }` })
  const pass = (m: THREE.Material, to: THREE.WebGLRenderTarget | null) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(qs, qc) }
  const halton = (i: number, b: number) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b) } return r }
  renderer.toneMapping = THREE.NoToneMapping
  const sunBase = new THREE.Vector3(1.75, 4.1, -6.2)

  function render(t: number, samples = 24) {
    for (const r of acc) { renderer.setRenderTarget(r); renderer.setClearColor(0, 0); renderer.clear() }
    let k = 0
    for (let i = 0; i < samples; i++) {
      pose(t + (halton(i + 1, 7) - .5) * shutter)
      const a = halton(i + 1, 2) * Math.PI * 2, q = Math.sqrt(halton(i + 1, 3)), b = halton(i + 1, 5) * Math.PI * 2, s = Math.sqrt(halton(i + 1, 11))
      cam.position.copy(eye); cam.lookAt(tgt); cam.updateMatrixWorld()
      right.setFromMatrixColumn(cam.matrixWorld, 0); upv.setFromMatrixColumn(cam.matrixWorld, 1)
      const f = path > 0 ? THREE.MathUtils.lerp(C.focus, Math.max(.3, eye.z - (FRIDGE.z - .35)), Math.min(1, path * 3)) : C.focus
      const ap = C.ap * (1 - path * .8), ox = Math.cos(a) * q * ap, oy = Math.sin(a) * q * ap
      cam.position.addScaledVector(right, ox).addScaledVector(upv, oy)
      // shift the frustum so the focal plane stays put while the lens moves
      const hh = Math.tan(cam.fov * Math.PI / 360) * f, hw = hh * cam.aspect
      cam.setViewOffset(w, h, halton(i + 1, 13) - .5 - ox / hw * w / 2, halton(i + 1, 17) - .5 + oy / hh * h / 2, w, h)
      K.sun.position.copy(sunBase).add(v.set(Math.cos(b) * s * .16, Math.sin(b) * s * .16, 0))
      K.lamp2.position.set(FRIDGE.x + Math.cos(b) * s * .2, 1.4 + Math.sin(b) * s * .35, FRIDGE.z - .45)
      renderer.setRenderTarget(one); renderer.setClearColor('#1c1410', 1); renderer.render(scene, cam)
      addM.uniforms.a.value = acc[k].texture; addM.uniforms.b.value = one.texture; pass(addM, acc[1 - k]); k = 1 - k
    }
    cam.clearViewOffset()
    blurM.uniforms.a.value = acc[k].texture; blurM.uniforms.k.value = 1 / samples; blurM.uniforms.th.value = .95; blurM.uniforms.d.value.set(3 / w, 0); pass(blurM, blurRT[0])
    blurM.uniforms.a.value = blurRT[0].texture; blurM.uniforms.k.value = 1; blurM.uniforms.th.value = 0; blurM.uniforms.d.value.set(0, 3 / h); pass(blurM, blurRT[1])
    Object.assign(finM.uniforms.a, { value: acc[k].texture }); finM.uniforms.g.value = blurRT[1].texture; finM.uniforms.k.value = 1 / samples; finM.uniforms.e.value = C.exp * 1.28; finM.uniforms.wash.value = C.wash; finM.uniforms.t.value = Math.floor(t * 24) % 97
    pass(finM, null)
  }
  /** Where each head sits on screen (0..1), so captions can follow the speaker. */
  function heads(t: number) {
    pose(t); cam.position.copy(eye); cam.lookAt(tgt); cam.clearViewOffset(); cam.updateMatrixWorld()
    return Object.fromEntries(Object.entries(P).map(([n, p]) => { p.headPosition(v).project(cam); return [n, [+(v.x / 2 + .5).toFixed(3), +(.5 - v.y / 2).toFixed(3)]] }))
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
  return { render, heads, shelf, renderer }
}
