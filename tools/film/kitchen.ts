import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js'

const A = '/tools/film/assets/'
export const FRIDGE = { x: -1.75, z: -2.02, w: .92, h: 1.98, d: .74, shelf: [.62, 1.0, 1.42, 1.72] }
/** The camera ends pressed against this point of the fridge's white back panel. */
export const INTO = new THREE.Vector3(FRIDGE.x, 1.235, FRIDGE.z - FRIDGE.d + .06)

function canvasTex(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas'); c.width = w; c.height = h
  draw(c.getContext('2d')!)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
  return t
}

export async function buildKitchen(scene: THREE.Scene, renderer: THREE.WebGLRenderer) {
  RectAreaLightUniformsLib.init()
  const tl = new THREE.TextureLoader(), gl = new GLTFLoader()
  const tex = async (n: string, rx: number, ry: number, srgb = true) => {
    const t = await tl.loadAsync(A + 'textures/' + n + '.webp')
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8
    if (srgb) t.colorSpace = THREE.SRGBColorSpace
    return t
  }
  const model = async (n: string, size: number) => {
    const g = (await gl.loadAsync(A + 'models/' + n + '.gltf')).scene
    const b = new THREE.Box3().setFromObject(g), s = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3())
    const k = size / Math.max(s.x, s.y, s.z)
    const o = new THREE.Group(); g.position.set(-c.x, -b.min.y, -c.z); o.add(g); o.scale.setScalar(k)
    o.traverse(m => { if ((m as THREE.Mesh).isMesh) m.castShadow = m.receiveShadow = true })
    return o
  }
  const std = (p: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ roughness: .7, ...p })
  const add = (o: THREE.Object3D, x: number, y: number, z: number, ry = 0, parent: THREE.Object3D = scene) => { o.position.set(x, y, z); o.rotation.y = ry; parent.add(o); return o }
  const box = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, r = .008, parent: THREE.Object3D = scene) => {
    const b = new THREE.Mesh(r ? new RoundedBoxGeometry(w, h, d, 3, r) : new THREE.BoxGeometry(w, h, d), m)
    b.castShadow = b.receiveShadow = true
    return add(b, x, y, z, 0, parent) as THREE.Mesh
  }

  // --- environment: a dim warm room with one bright window, for reflections
  const env = new THREE.Scene()
  const ebox = (c: string, i: number, s: number[], p: number[]) => { const m = new THREE.Mesh(new THREE.BoxGeometry(...s as [number, number, number]), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i) })); m.position.set(p[0], p[1], p[2]); env.add(m) }
  env.background = new THREE.Color('#2b211b')
  ebox('#ffe3bd', 9, [3, 1.8, .1], [1, 1.5, -5]); ebox('#fff0dc', .8, [8, .1, 8], [0, 4, 0]); ebox('#6b4a33', .5, [10, .1, 10], [0, -2, 0]); ebox('#ffd9b0', 1.2, [.1, 3, 4], [6, 1, 2])
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(env, .03).texture
  scene.environmentIntensity = .55

  const wall = std({ color: '#e9dccb', roughness: .95 })
  const oak = std({ map: await tex('oak_d', 1, 1), roughnessMap: await tex('oak_r', 1, 1, false), color: '#e3c7a8' })
  const paint = std({ color: '#dcd3c4', roughness: .55 })
  const dark = std({ color: '#4b5145', roughness: .55 })
  const stone = std({ map: await tex('marble_d', .6, .6), color: '#fff8f0', roughness: .22 })
  const brass = std({ color: '#c9974f', metalness: 1, roughness: .28 })
  const steel = std({ color: '#c9ccce', metalness: 1, roughness: .32 })
  const red = std({ color: '#c42222', roughness: .3 })

  // --- shell
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 11), std({ map: await tex('floor_d', 5, 4.6), color: '#e0bf9c', roughness: .42 }))
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; floor.position.z = 1; scene.add(floor)
  box(12, .1, 11, wall, 0, 2.95, 1, 0)
  const Z = -2.8, W = { x0: -.55, x1: 2.45, y0: 1.08, y1: 2.42 }
  box(W.x0 + 6, 3, .3, wall, (W.x0 - 6) / 2, 1.45, Z - .15, 0)
  box(6 - W.x1, 3, .3, wall, (W.x1 + 6) / 2, 1.45, Z - .15, 0)
  box(W.x1 - W.x0, W.y0 + .05, .3, wall, (W.x0 + W.x1) / 2, W.y0 / 2 - .025, Z - .15, 0)
  box(W.x1 - W.x0, 3 - W.y1, .3, wall, (W.x0 + W.x1) / 2, (3 + W.y1) / 2, Z - .15, 0)
  box(.2, 3, 11, wall, 4, 1.45, 1, 0); box(.2, 3, 11, wall, -3.6, 1.45, 1, 0)
  // window frame and the garden outside, thrown out of focus
  const frame = std({ color: '#f4ece0', roughness: .5 })
  for (const x of [W.x0, W.x0 + (W.x1 - W.x0) / 3, W.x0 + (W.x1 - W.x0) * 2 / 3, W.x1]) box(.055, W.y1 - W.y0 + .06, .09, frame, x, (W.y0 + W.y1) / 2, Z - .1)
  for (const y of [W.y0, W.y1]) box(W.x1 - W.x0 + .06, .055, .09, frame, (W.x0 + W.x1) / 2, y, Z - .1)
  box(W.x1 - W.x0 + .2, .04, .3, stone, (W.x0 + W.x1) / 2, W.y0 - .01, Z - .02)
  const garden = canvasTex(1024, 512, c => {
    const g = c.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, '#fff1e2'); g.addColorStop(.5, '#ffe3c8'); g.addColorStop(1, '#c99a6c')
    c.fillStyle = g; c.fillRect(0, 0, 1024, 512)
    let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647
    for (let i = 0; i < 260; i++) {
      const x = r() * 1024, k = Math.abs(x / 1024 - .55) * 1.4, y = 512 - r() * (130 + k * 330), rad = 14 + r() * 42
      const col = r() > .35 ? [88 + r() * 60, 104 + r() * 46, 58 + r() * 30] : [240, 205 + r() * 30, 130 + r() * 40]
      const q = c.createRadialGradient(x, y, 0, x, y, rad); q.addColorStop(0, `rgba(${col},.55)`); q.addColorStop(1, `rgba(${col},0)`)
      c.fillStyle = q; c.fillRect(x - rad, y - rad, rad * 2, rad * 2)
    }
  })
  const out = new THREE.Mesh(new THREE.PlaneGeometry(9, 4.5), new THREE.MeshBasicMaterial({ map: garden, color: new THREE.Color(1.25, 1.2, 1.12) }))
  add(out, 1, 1.7, Z - 2.4)
  // linen roman blinds
  const linen = std({ color: '#f3e3cb', roughness: 1, emissive: '#ffd2a8', emissiveIntensity: .3 })
  for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) box((W.x1 - W.x0) / 3 - .09, .1, .035 + k * .012, linen, W.x0 + (W.x1 - W.x0) * (i + .5) / 3, W.y1 - .06 - k * .075, Z - .02, .012)

  // --- back counter
  const cab = (x0: number, x1: number, n: number, y: number, h: number, z: number, d: number, m: THREE.Material) => {
    box(x1 - x0, h, d, m, (x0 + x1) / 2, y + h / 2, z, .004)
    const w = (x1 - x0) / n
    for (let i = 0; i < n; i++) {
      const cx = x0 + w * (i + .5), f = z + d / 2
      box(w - .012, h - .02, .02, m, cx, y + h / 2, f + .01, .004)
      const t = .055
      for (const [bw, bh, bx, by] of [[w - .012, t, 0, h / 2 - .01 - t / 2], [w - .012, t, 0, -h / 2 + .01 + t / 2], [t, h - .02, w / 2 - .006 - t / 2, 0], [t, h - .02, -w / 2 + .006 + t / 2, 0]]) box(bw, bh, .014, m, cx + bx, y + h / 2 + by, f + .025, .003)
      const hx = cx + (i % 2 ? -1 : 1) * (w / 2 - .06)
      const k = new THREE.Mesh(new THREE.CylinderGeometry(.006, .006, .13, 12), brass); k.castShadow = true; add(k, hx, y + (y > 1 ? .14 : h - .14), f + .055)
    }
  }
  const cz = Z + .31
  cab(-1.2, 3.9, 8, .1, .78, cz, .6, dark)
  box(5.12, .045, .66, stone, 1.36, .905, cz + .01)
  const tile = canvasTex(512, 256, c => { c.fillStyle = '#c9bba8'; c.fillRect(0, 0, 512, 256); for (let y = 0; y < 8; y++) for (let x = -1; x < 8; x++) { const v = 236 + ((x * 7 + y * 13) % 5) * 3; c.fillStyle = `rgb(${v},${v - 8},${v - 20})`; c.fillRect(x * 64 + (y % 2) * 32 + 2, y * 32 + 2, 60, 28) } })
  tile.wrapS = tile.wrapT = THREE.RepeatWrapping
  const tl2 = tile.clone(); tl2.repeat.set(1.35, 1.5); tl2.needsUpdate = true
  const back = (x0: number, x1: number) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, .66), std({ map: tl2, roughness: .18 })); p.receiveShadow = true; add(p, (x0 + x1) / 2, 1.26, Z + .006) }
  back(-1.24, W.x0 - .06); back(W.x1 + .06, 3.9)
  cab(2.62, 3.9, 2, 1.62, .95, Z + .19, .34, paint)
  // oak shelf left of the window
  box(.6, .035, .24, oak, -.92, 1.62, Z + .13); box(.6, .035, .24, oak, -.92, 2.0, Z + .13)
  // tap
  const tap = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0, 0], [0, .28, 0], [0, .37, .05], [0, .38, .14], [0, .3, .18]].map(p => new THREE.Vector3(...p as [number, number, number]))), 40, .012, 12), brass)
  tap.castShadow = true; add(tap, .95, .925, Z + .14)

  // --- island where the children gather
  const I = { x: 1.42, z: -.62, w: 1.75, d: .78 }
  box(I.w - .16, .8, I.d - .3, paint, I.x, .47, I.z + .08, .006)
  for (let i = 0; i < 9; i++) box(.16, .74, .012, paint, I.x - I.w / 2 + .2 + i * .17, .47, I.z + .08 + (I.d - .3) / 2 + .006, .004)
  box(I.w, .05, I.d, oak, I.x, .905, I.z, .01)
  // stools
  const stool = (x: number, z: number, h: number) => {
    const seat = new THREE.Mesh(new THREE.CylinderGeometry(.17, .16, .04, 40), oak); seat.castShadow = seat.receiveShadow = true; add(seat, x, h - .02, z)
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + i * Math.PI / 2, top = new THREE.Vector3(x + Math.cos(a) * .11, h - .04, z + Math.sin(a) * .11), bot = new THREE.Vector3(x + Math.cos(a) * .2, 0, z + Math.sin(a) * .2)
      const l = new THREE.Mesh(new THREE.CylinderGeometry(.013, .011, top.distanceTo(bot), 12), std({ color: '#2a2320', roughness: .4 }))
      l.position.copy(top).add(bot).multiplyScalar(.5); l.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), top.clone().sub(bot).normalize()); l.castShadow = true; scene.add(l)
    }
  }
  stool(1.28, -1.22, .74); stool(2.52, -.55, .6)

  // pendants over the island
  for (const x of [.95, 1.9]) {
    const pts = [[.02, .2], [.03, .19], [.05, .17], [.12, .1], [.165, .0], [.16, 0], [.11, .095], [.03, .17]].map(p => new THREE.Vector2(p[0], p[1]))
    const sh = new THREE.Mesh(new THREE.LatheGeometry(pts, 48), std({ color: '#c42222', roughness: .35, side: THREE.DoubleSide })); sh.castShadow = true; add(sh, x, 1.98, -.62)
    const c = new THREE.Mesh(new THREE.CylinderGeometry(.004, .004, .8, 6), dark); add(c, x, 2.56, -.62)
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(.035, 20, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 3.4, 1.9) })); add(bulb, x, 2.05, -.62)
    const pl = new THREE.PointLight('#ffb36b', .55, 3, 2); add(pl, x, 1.95, -.62)
  }

  // --- things a family leaves around
  const M = Object.fromEntries(await Promise.all([['pot_enamel_01', .27], ['brass_pot_01', .24], ['potted_plant_04', .34], ['wooden_bowl_01', .3], ['wooden_cutting_board', .42], ['food_apple_01', .078], ['lemon', .085], ['yellow_onion', .085], ['food_pomegranate_01', .1], ['food_lime_01', .058], ['food_avocado_01', .1], ['sweet_potato', .15]].map(async ([n, s]) => [n, await model(n as string, s as number)]))) as Record<string, THREE.Group>
  const put = (n: string, x: number, y: number, z: number, ry = 0, k = 1, parent: THREE.Object3D = scene, rz = 0) => { const o = M[n].clone(); o.scale.multiplyScalar(k); add(o, x, y, z, ry, parent); o.rotation.z = rz; return o }
  put('pot_enamel_01', 2.95, .93, cz, .5); put('brass_pot_01', -.95, .93, cz + .02, 1); put('potted_plant_04', 2.18, .93, Z + .22, 0, 1); put('potted_plant_04', -.2, .93, Z + .2, 2, .8)
  put('brass_pot_01', -.8, 1.64, Z + .13, 2, .7); put('wooden_bowl_01', -1.05, 2.02, Z + .13, 0, .8)
  put('wooden_bowl_01', 1.72, .93, -.62)
  put('food_apple_01', 1.67, .965, -.6); put('food_apple_01', 1.76, .965, -.66, 2); put('lemon', 1.75, .97, -.55, 1); put('food_pomegranate_01', 1.7, 1.01, -.64, .4, .9)
  put('wooden_cutting_board', 1.05, .93, -.5, 1.35); put('yellow_onion', 1.02, .952, -.47)

  // --- fridge
  const F = FRIDGE, fr = new THREE.Group(); fr.position.set(F.x, 0, F.z); scene.add(fr)
  const shell = std({ color: '#f2ede5', roughness: .28 })
  const inner = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .5, emissive: '#ffffff', emissiveIntensity: 0 })
  const t = .045, y0 = .08
  box(F.w, t, F.d, shell, 0, F.h - t / 2, -F.d / 2, .008, fr); box(F.w, .08, F.d - .05, dark, 0, .04, -F.d / 2 - .02, 0, fr)
  box(t, F.h - y0, F.d, shell, -F.w / 2 + t / 2, (F.h + y0) / 2, -F.d / 2, .008, fr); box(t, F.h - y0, F.d, shell, F.w / 2 - t / 2, (F.h + y0) / 2, -F.d / 2, .008, fr)
  const iw = F.w - t * 2
  box(iw, F.h - y0, .02, inner, 0, (F.h + y0) / 2, -F.d + .03, 0, fr)
  for (const s of [-1, 1]) box(.006, F.h - y0 - t, F.d - .04, inner, s * (iw / 2 - .003), (F.h + y0) / 2 - t / 2, -F.d / 2, 0, fr)
  box(iw, .006, F.d - .04, inner, 0, F.h - t - .003, -F.d / 2, 0, fr); box(iw, .03, F.d - .02, inner, 0, y0 + .015, -F.d / 2, 0, fr)
  const glass = new THREE.MeshPhysicalMaterial({ color: '#eef7f5', transparent: true, opacity: .34, roughness: .05, metalness: 0 })
  const edge = std({ color: '#ffffff', roughness: .25, emissive: '#cfe6e2', emissiveIntensity: .25 })
  for (const y of F.shelf) { const g = box(iw, .007, F.d - .14, glass, 0, y, -F.d / 2 - .03, 0, fr); g.castShadow = false; box(iw, .016, .012, edge, 0, y, -.105, .004, fr) }
  // crisper drawers
  const drawer = new THREE.MeshPhysicalMaterial({ color: '#f3fbfa', transparent: true, opacity: .4, roughness: .15 })
  for (const s of [-1, 1]) { const g = box(iw / 2 - .02, .24, F.d - .2, drawer, s * iw / 4, .25, -F.d / 2 - .02, .01, fr); g.castShadow = false; box(iw / 2 - .1, .02, .02, edge, s * iw / 4, .33, -.1, .006, fr) }

  // food on the shelves: grouped left and right so the camera has a way through the middle one
  const lathe = (p: number[][], m: THREE.Material) => { const o = new THREE.Mesh(new THREE.LatheGeometry(p.map(q => new THREE.Vector2(q[0], q[1])), 48), m); o.castShadow = o.receiveShadow = true; return o }
  const tomatoM = new THREE.MeshPhysicalMaterial({ color: '#cf1f16', roughness: .28, clearcoat: .6, clearcoatRoughness: .2 }), leaf = std({ color: '#3f6b2a', roughness: .7, side: THREE.DoubleSide })
  const tomato = (r: number) => {
    const g = new THREE.Group(), geo = new THREE.SphereGeometry(r, 48, 32), p = geo.attributes.position
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), q = Math.hypot(x, z) / r; const rib = 1 + Math.cos(a * 5) * .025 * Math.sin(Math.min(1, q) * Math.PI); p.setXYZ(i, x * rib, y * .82 - Math.exp(-q * q * 22) * r * .2 * Math.sign(y), z * rib) }
    geo.computeVertexNormals(); const b = new THREE.Mesh(geo, tomatoM); b.castShadow = true; g.add(b)
    for (let i = 0; i < 5; i++) { const s = new THREE.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(r * .1, r * .3, 0, r * .62); s.quadraticCurveTo(-r * .1, r * .3, 0, 0); const l = new THREE.Mesh(new THREE.ShapeGeometry(s), leaf); l.rotation.set(-1.35, 0, 0); const h = new THREE.Group(); h.add(l); h.position.y = r * .7; h.rotation.y = i * 1.257; g.add(h) }
    const st = new THREE.Mesh(new THREE.CylinderGeometry(r * .05, r * .07, r * .3, 8), leaf); st.position.y = r * .8; g.add(st)
    return g
  }
  const S = F.shelf, zf = -.32
  const T = (x: number, y: number, z: number, r = .042) => add(tomato(r), x, y + r * .82, z, x * 40, fr)
  const milk = (x: number, y: number, z: number, k = 1) => {
    const g = new THREE.Group()
    g.add(lathe([[0, 0], [.043, 0], [.046, .01], [.046, .15], [.04, .18], [.022, .215], [.021, .24]], new THREE.MeshPhysicalMaterial({ color: '#fffdf8', roughness: .12, clearcoat: 1 })))
    const cap = lathe([[0, .262], [.025, .262], [.026, .236], [.0, .236]], red); g.add(cap); g.scale.setScalar(k); add(g, x, y, z, 0, fr)
  }
  const jar = (x: number, y: number, z: number, c: string, h = .11, r = .04) => {
    const g = new THREE.Group(); g.add(lathe([[0, 0], [r, 0], [r * 1.04, .008], [r * 1.04, h * .82], [r * .86, h * .92], [r * .86, h]], new THREE.MeshPhysicalMaterial({ color: c, roughness: .15, clearcoat: 1 })))
    g.add(lathe([[0, h + .018], [r * .92, h + .018], [r * .94, h - .004], [0, h - .004]], brass)); add(g, x, y, z, 0, fr)
  }
  const eggs = (x: number, y: number, z: number) => {
    const g = new THREE.Group(); const tray = std({ color: '#b9a48c', roughness: 1 }); box(.27, .03, .11, tray, 0, .015, 0, .01, g)
    const pr = Array.from({ length: 20 }, (_, i) => { const a = i / 19 * Math.PI; return [Math.sin(a) * .0215 * (1 - .13 * Math.cos(a + Math.PI)), -.029 * Math.cos(a)] })
    for (let i = 0; i < 10; i++) { const e = lathe(pr.map(p => [Math.max(0, p[0]), p[1]]), std({ color: i % 3 ? '#d9a77c' : '#ecd0b2', roughness: .55 })); add(e, -.108 + (i % 5) * .054, .052, i < 5 ? -.027 : .027, 0, g) }
    add(g, x, y, z, .06, fr)
  }
  const cuc = (x: number, y: number, z: number, ry: number) => { const m = new THREE.Mesh(new THREE.CapsuleGeometry(.018, .13, 12, 24), std({ color: '#3c6a2c', roughness: .45 })); m.castShadow = true; add(m, x, y + .018, z, 0, fr); m.rotation.set(0, ry, Math.PI / 2) }
  const cheese = (x: number, y: number, z: number, ry: number) => { const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(.15, .03); s.lineTo(.15, -.05); s.closePath(); const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: .07, bevelSize: .003, bevelThickness: .003, bevelSegments: 2 }), std({ color: '#f1bd4b', roughness: .5 })); m.castShadow = true; m.rotation.x = -Math.PI / 2; const g = new THREE.Group(); g.add(m); add(g, x, y, z, ry, fr) }
  const herb = (x: number, y: number, z: number) => {
    const g = new THREE.Group(); let s = 3; const r = () => (s = (s * 16807) % 2147483647) / 2147483647
    const lg = new THREE.CircleGeometry(.0125, 16)
    for (let i = 0; i < 90; i++) { const l = new THREE.Mesh(lg, i % 3 ? leaf : std({ color: '#5d8f3a', side: THREE.DoubleSide })); const a = r() * 6.28, q = Math.sqrt(r()) * .055; l.position.set(Math.cos(a) * q, .1 + r() * .1 - q * .5, Math.sin(a) * q); l.rotation.set(r() * 3, r() * 3, r() * 3); l.castShadow = true; g.add(l) }
    const gl2 = lathe([[0, 0], [.03, 0], [.034, .09]], new THREE.MeshPhysicalMaterial({ color: '#e4f3ef', transparent: true, opacity: .45, roughness: .05 })); g.add(gl2)
    for (let i = 0; i < 12; i++) { const st = new THREE.Mesh(new THREE.CylinderGeometry(.0015, .0015, .13, 5), leaf); st.position.set((r() - .5) * .03, .07, (r() - .5) * .03); st.rotation.set((r() - .5) * .3, 0, (r() - .5) * .3); g.add(st) }
    add(g, x, y, z, 0, fr)
  }
  const P = (n: string, x: number, y: number, z: number, ry = 0, k = 1) => put(n, x, y, z, ry, k, fr)
  const from = fr.children.length
  // shelf 0 (low)
  P('sweet_potato', -.3, S[0], zf + .02, .5, 1.25); P('sweet_potato', -.27, S[0], zf - .12, .2, 1.2); P('yellow_onion', -.13, S[0], zf + .06, 1, 1.15); P('yellow_onion', -.04, S[0], zf - .02, 2, 1.15); P('yellow_onion', -.12, S[0], zf - .08, 3, 1.15); P('food_avocado_01', .1, S[0], zf + .03, .3, 1.15); P('food_avocado_01', .21, S[0], zf + .04, 1.4, 1.15); P('food_pomegranate_01', .32, S[0], zf - .02, 1, 1.1); P('food_pomegranate_01', .22, S[0], zf - .12, 2, 1.1)
  // shelf 1 (the one the camera glides over)
  T(-.35, S[1], zf + .14, .05); T(-.25, S[1], zf + .12, .052); T(-.34, S[1], zf + .03, .05); T(-.24, S[1], zf + .015, .05); T(-.3, S[1] + .075, zf + .08, .048); milk(-.2, S[1], zf - .16, 1.12); milk(-.315, S[1], zf - .19, 1.2); jar(-.08, S[1], zf - .24, '#e8e0cf', .12, .046)
  P('lemon', .22, S[1], zf + .15, .4, 1.1); P('lemon', .33, S[1], zf + .14, 1.9, 1.1); P('food_lime_01', .17, S[1], zf + .07, 1, 1.2); P('food_pomegranate_01', .32, S[1], zf + .01, 0, 1.15); jar(.2, S[1], zf - .1, '#b3200f', .13, .046); jar(.32, S[1], zf - .15, '#e0a13a', .15, .046); P('food_apple_01', .1, S[1], zf - .16, 1, 1.05); jar(.09, S[1], zf - .27, '#7a2f1a', .14, .042)
  // shelf 2
  eggs(-.24, S[2], zf + .06); herb(0, S[2], zf - .02); herb(-.09, S[2], zf - .15); cheese(.07, S[2], zf + .1, .2); jar(.35, S[2], zf - .02, '#7d8f2f', .13, .044); jar(-.2, S[2], zf - .16, '#efe6d6', .14, .045); jar(-.31, S[2], zf - .16, '#b5542b', .13, .045); P('food_apple_01', .29, S[2], zf + .12, 1, 1.05); P('food_apple_01', .22, S[2], zf - .03, 1, 1.05); P('food_apple_01', .31, S[2] + .06, zf + .05, 3, 1.05)
  // shelf 3
  jar(-.33, S[3], zf, '#c9731d', .12, .046); jar(-.22, S[3], zf - .05, '#5b1a1a', .14, .044); jar(-.11, S[3], zf, '#d8c07a', .11, .046); jar(0, S[3], zf - .06, '#a33a22', .13, .044); box(.26, .06, .15, std({ color: '#fbf2d8', roughness: .4 }), .22, S[3] + .035, zf, .01, fr); box(.2, .05, .12, std({ color: '#f1c862', roughness: .5 }), .2, S[3] + .092, zf, .008, fr)
  const food = fr.children.slice(from)
  // drawers
  for (let i = 0; i < 5; i++) cuc(-.28 + i * .045, .16 + (i % 2) * .035, zf + .05, 1.4 + i * .06)
  for (let i = 0; i < 5; i++) T(.1 + i * .06, .14, zf + (i % 2) * .08)

  // door, hinged on the wall side
  const door = new THREE.Group(); door.position.set(-F.w / 2, 0, 0); fr.add(door)
  box(F.w, F.h - y0, .06, shell, F.w / 2, (F.h + y0) / 2, .034, .014, door)
  const liner = std({ color: '#fbfaf7', roughness: .5 })
  box(F.w - .08, F.h - y0 - .1, .02, liner, F.w / 2, (F.h + y0) / 2, -.004, .004, door)
  for (const y of [.45, .92, 1.36]) { box(F.w - .14, .012, .1, liner, F.w / 2, y, -.06, .004, door); const g = box(F.w - .14, .07, .006, drawer, F.w / 2, y + .045, -.11, 0, door); g.castShadow = false }
  const dm = (x: number, y: number, c: string, h: number) => { const g = lathe([[0, 0], [.032, 0], [.034, .01], [.034, h * .65], [.013, h * .85], [.013, h]], new THREE.MeshPhysicalMaterial({ color: c, roughness: .15, clearcoat: 1 })); add(g, x, y + .008, -.06, 0, door) }
  dm(.2, .46, '#7a2417', .24); dm(.3, .46, '#d9b04e', .26); dm(.42, .46, '#3d5a22', .25); dm(.6, .46, '#fdf7ec', .22); dm(.25, .93, '#c4391d', .17); dm(.4, .93, '#e8d9b0', .16); dm(.7, .93, '#a8611e', .18)
  const bar = new THREE.Mesh(new THREE.CapsuleGeometry(.011, .5, 8, 16), brass); bar.castShadow = true; add(bar, F.w - .07, 1.12, .115, 0, door)
  for (const y of [.9, 1.34]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.007, .007, .05, 10), brass); p.rotation.x = Math.PI / 2; add(p, F.w - .07, y, .09, 0, door) }
  const handle = new THREE.Object3D(); add(handle, F.w - .07, 1.14, .13, 0, door)
  // a child's drawing held by a magnet
  const art = canvasTex(256, 320, c => {
    c.fillStyle = '#fffdf6'; c.fillRect(0, 0, 256, 320); c.lineWidth = 7; c.lineCap = 'round'
    c.strokeStyle = '#F47B35'; c.beginPath(); c.arc(200, 60, 26, 0, 7); c.stroke()
    const m = (x: number, h: number, col: string) => { c.strokeStyle = col; c.beginPath(); c.arc(x, 250 - h, 16, 0, 7); c.moveTo(x, 266 - h); c.lineTo(x, 262 - h + h * .5); c.lineTo(x - 14, 268); c.moveTo(x, 262 - h + h * .5); c.lineTo(x + 14, 268); c.moveTo(x - 24, 285 - h); c.lineTo(x + 24, 285 - h); c.stroke() }
    m(60, 120, '#D62828'); m(115, 70, '#2f6f9f'); m(160, 80, '#4b8b3b'); m(205, 55, '#8a4fa0')
  })
  const paper = new THREE.Mesh(new THREE.PlaneGeometry(.17, .21), std({ map: art, roughness: .9, side: THREE.DoubleSide })); add(paper, .36, 1.42, .068, 0, door); paper.rotation.z = .05
  const mag = new THREE.Mesh(new THREE.CylinderGeometry(.014, .014, .012, 24), red); mag.rotation.x = Math.PI / 2; add(mag, .36, 1.51, .074, 0, door)
  box(.16, 2.5, .8, paint, F.x - F.w / 2 - .1, 1.25, F.z - .38); box(F.w + .3, .55, .7, paint, F.x, 2.3, F.z - .4)

  // --- lights
  const sun = new THREE.DirectionalLight('#ffbf7a', 7.5)
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .02
  Object.assign(sun.shadow.camera, { left: -4.5, right: 4.5, top: 4, bottom: -4, near: .5, far: 16 })
  sun.target.position.set(.7, .4, -.4); scene.add(sun, sun.target)
  const winLight = new THREE.RectAreaLight('#ffe0c0', 7, W.x1 - W.x0, W.y1 - W.y0); winLight.position.set((W.x0 + W.x1) / 2, (W.y0 + W.y1) / 2, Z + .02); winLight.lookAt(.9, .9, 3); scene.add(winLight)
  scene.add(new THREE.HemisphereLight('#ffeedd', '#6b4a38', .75))
  const lamp = new THREE.PointLight('#fff6ea', 0, 4.5, 1.6); lamp.position.set(F.x, 1.78, F.z - .12)
  const lamp2 = new THREE.SpotLight('#fff3e2', 0, 5, 1.0, .8, 1.3); lamp2.position.set(F.x, 1.45, F.z - .5); lamp2.target.position.set(F.x + .55, .9, F.z + 1.6)
  lamp2.castShadow = true; lamp2.shadow.mapSize.set(1024, 1024); lamp2.shadow.bias = -.001
  scene.add(lamp, lamp2, lamp2.target)

  // light shafts and dust
  const shaftTex = canvasTex(64, 256, c => { const g = c.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, 'rgba(255,214,160,.75)'); g.addColorStop(1, 'rgba(255,200,140,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 256); const h = c.createLinearGradient(0, 0, 64, 0); h.addColorStop(0, '#000'); h.addColorStop(.3, 'rgba(0,0,0,0)'); h.addColorStop(.7, 'rgba(0,0,0,0)'); h.addColorStop(1, '#000'); c.globalCompositeOperation = 'destination-out'; c.fillStyle = h; c.fillRect(0, 0, 64, 256) })
  const shafts: THREE.Mesh[] = []
  for (let i = 0; i < 9; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(.42, 3.4), new THREE.MeshBasicMaterial({ map: shaftTex, transparent: true, opacity: .085, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }))
    m.geometry.translate(0, -1.7, 0); m.position.set(W.x0 + .2 + i * .33, W.y1 - .25, Z + .05); m.rotation.set(-1.02, 0, .0); shafts.push(m); scene.add(m)
  }
  const N = 130, dp = new Float32Array(N * 3); let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < N; i++) dp.set([-1 + r() * 4, .5 + r() * 1.9, -2.4 + r() * 3.6], i * 3)
  const dust = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(dp, 3)), new THREE.PointsMaterial({ map: canvasTex(32, 32, c => { const g = c.createRadialGradient(16, 16, 0, 16, 16, 15); g.addColorStop(0, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 32, 32) }), color: '#ffd9a6', size: .011, transparent: true, opacity: .32, depthWrite: false, blending: THREE.AdditiveBlending }))
  scene.add(dust)

  return {
    door, handle, sun, lamp2, dust, food,
    /** amount 0..1 the fridge light is on; white 0..1 how far the back panel has bloomed */
    fridgeLight(k: number, white: number) { lamp.intensity = k * 3.2; lamp2.intensity = k * 15; inner.emissiveIntensity = k * (.28 + white * 3); lamp.intensity += white * 4 },
  }
}
