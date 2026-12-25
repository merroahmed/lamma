import * as THREE from 'three'

type BoneMeta = { name: string; parent: number; head: [number, number, number] }
type Meta = { name: string; verts: number; indices: number; scale: number; height: number; bones: BoneMeta[] }

/** A direction a limb points in, in the character's own space (+z is forward, +x is their left). */
export type Dir = { x: number; y: number; z: number }
const d = (x: number, y: number, z: number): Dir => ({ x, y, z })

export type Pose = {
  armL: Dir; foreL: Dir; armR: Dir; foreR: Dir
  legL: Dir; shinL: Dir; legR: Dir; shinR: Dir
  /** degrees */
  lean: number; twist: number; headYaw: number; headPitch: number; headRoll: number
  /** walk cycle */
  phase: number; stride: number
  /** 0..1, how much the right hand follows `reach` (world space) */
  grip: number
}

const LIMBS: [keyof Pose, string, string][] = [
  ['armL', 'upperarmL', 'lowerarmL'], ['foreL', 'lowerarmL', 'wristL'],
  ['armR', 'upperarmR', 'lowerarmR'], ['foreR', 'lowerarmR', 'wristR'],
  ['legL', 'upperlegL', 'lowerlegL'], ['shinL', 'lowerlegL', 'footL'],
  ['legR', 'upperlegR', 'lowerlegR'], ['shinR', 'lowerlegR', 'footR'],
]
const DEG = Math.PI / 180

export class Person {
  root = new THREE.Group()
  bones: Record<string, THREE.Bone> = {}
  mesh: THREE.SkinnedMesh
  reach = new THREE.Vector3()
  headHeight: number
  pose: Pose = {
    armL: d(.16, -1, .05), foreL: d(.08, -1, .22), armR: d(-.16, -1, .05), foreR: d(-.08, -1, .22),
    legL: d(.05, -1, 0), shinL: d(.02, -1, -.03), legR: d(-.05, -1, 0), shinR: d(-.02, -1, -.03),
    lean: 0, twist: 0, headYaw: 0, headPitch: 0, headRoll: 0, phase: 0, stride: 0, grip: 0,
  }
  private rest: Record<string, THREE.Vector3> = {}
  private seed = Math.random() * 10

  constructor(meta: Meta, buf: ArrayBuffer, material: THREE.Material) {
    const n = meta.verts, pad = (x: number) => x + ((4 - (x % 4)) % 4)
    const q = new Int16Array(buf, 0, n * 3)
    const pos = new Float32Array(n * 3)
    for (let i = 0; i < pos.length; i++) pos[i] = q[i] * meta.scale
    let o = pad(n * 6)
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    geo.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(buf, o, n * 4), 4)); o += n * 4
    geo.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(buf, o, n * 4), 4, true)); o += n * 4
    geo.setIndex(new THREE.BufferAttribute(new Uint16Array(buf, o, meta.indices), 1))
    geo.computeVertexNormals()
    const heads = meta.bones.map(b => new THREE.Vector3(...b.head))
    const list = meta.bones.map((b, i) => {
      const bone = new THREE.Bone()
      bone.name = b.name
      bone.position.copy(heads[i])
      if (b.parent >= 0) bone.position.sub(heads[b.parent])
      this.bones[b.name] = bone
      return bone
    })
    meta.bones.forEach((b, i) => { if (b.parent >= 0) list[b.parent].add(list[i]) })
    const at = (name: string) => heads[meta.bones.findIndex(b => b.name === name)]
    for (const [, a, b] of LIMBS) this.rest[a] = at(b).clone().sub(at(a)).normalize()
    this.mesh = new THREE.SkinnedMesh(geo, material)
    this.mesh.add(list[0])
    this.mesh.bind(new THREE.Skeleton(list))
    this.mesh.castShadow = true
    this.mesh.frustumCulled = false
    this.root.add(this.mesh)
    this.headHeight = meta.height
  }

  /** Orients a bone so its limb points along `dir`, carrying the parent's twist along. */
  private aim(name: string, dir: THREE.Vector3, parentQ: THREE.Quaternion) {
    const now = this.rest[name].clone().applyQuaternion(parentQ)
    const world = new THREE.Quaternion().setFromUnitVectors(now, dir.clone().normalize()).multiply(parentQ)
    this.bones[name].quaternion.copy(parentQ).invert().multiply(world)
    return world
  }

  update(time: number) {
    const p = this.pose, b = this.bones
    const breath = Math.sin(time * 1.5 + this.seed) * .6
    const E = (x: number, y: number, z: number) => new THREE.Euler(x * DEG, y * DEG, z * DEG, 'YXZ')
    const sway = Math.sin(time * .7 + this.seed) * .8
    for (const s of ['spine05', 'spine04', 'spine03', 'spine02', 'spine01'])
      b[s]?.setRotationFromEuler(E(p.lean / 5 + (s === 'spine02' ? breath : 0), p.twist / 5, sway / 5))
    b.neck?.setRotationFromEuler(E(p.headPitch * .4, p.headYaw * .4, p.headRoll * .4))
    b.head.setRotationFromEuler(E(p.headPitch * .6 - breath * .5, p.headYaw * .6 + sway, p.headRoll * .6))

    const spineQ = new THREE.Quaternion()
    for (const s of ['spine05', 'spine04', 'spine03', 'spine02', 'spine01']) if (b[s]) spineQ.multiply(b[s].quaternion)
    const v = (x: Dir) => new THREE.Vector3(x.x, x.y, x.z)
    const swing = Math.sin(p.phase), st = p.stride
    for (const s of ['L', 'R'] as const) {
      const k = s === 'L' ? 1 : -1
      const leg = v(p[`leg${s}`]).add(new THREE.Vector3(0, 0, swing * k * st))
      const shin = v(p[`shin${s}`]).add(new THREE.Vector3(0, 0, swing * k * st * .6 - Math.max(0, Math.cos(p.phase) * k) * st * 1.1))
      this.aim('lowerleg' + s, shin, this.aim('upperleg' + s, leg, new THREE.Quaternion()))
      b['foot' + s].quaternion.copy(b['lowerleg' + s].quaternion).premultiply(b['upperleg' + s].quaternion).invert()
      const arm = v(p[`arm${s}`]).add(new THREE.Vector3(0, 0, -swing * k * st * .5)).applyQuaternion(spineQ)
      const fore = v(p[`fore${s}`]).add(new THREE.Vector3(0, 0, -swing * k * st * .5)).applyQuaternion(spineQ)
      this.aim('lowerarm' + s, fore, this.aim('upperarm' + s, arm, spineQ))
    }
    if (p.grip > .001) this.solveGrip(spineQ, p.grip)
  }

  private solveGrip(spineQ: THREE.Quaternion, w: number) {
    this.root.updateWorldMatrix(true, true)
    const inv = this.root.getWorldQuaternion(new THREE.Quaternion()).invert()
    const S = this.bones.upperarmR.getWorldPosition(new THREE.Vector3())
    const A = this.bones.lowerarmR.position.length(), B = this.bones.wristR.position.length() * 1.28
    const to = this.reach.clone().sub(S).applyQuaternion(inv)
    const L = Math.min(to.length(), (A + B) * .995); to.normalize()
    const pole = new THREE.Vector3(-.5, -1, -.25)
    pole.addScaledVector(to, -pole.dot(to)).normalize()
    const c = (A * A + L * L - B * B) / (2 * A * L), s = Math.sqrt(Math.max(0, 1 - c * c))
    const upper = to.clone().multiplyScalar(c).addScaledVector(pole, s)
    const fore = to.clone().multiplyScalar(L).addScaledVector(upper, -A).normalize()
    const arm0 = this.bones.upperarmR.quaternion.clone(), fore0 = this.bones.lowerarmR.quaternion.clone()
    this.aim('lowerarmR', fore, this.aim('upperarmR', upper, spineQ))
    this.bones.upperarmR.quaternion.slerp(arm0, 1 - w)
    this.bones.lowerarmR.quaternion.slerp(fore0, 1 - w)
  }

  headPosition(out: THREE.Vector3) {
    this.bones.head.getWorldPosition(out)
    out.y += this.headHeight * .13
    return out
  }
}

export async function loadPeople(base: string, material: THREE.Material) {
  const metas: Meta[] = await (await fetch(base + 'people.json')).json()
  const all = await Promise.all(metas.map(async m => new Person(m, await (await fetch(base + m.name + '.bin')).arrayBuffer(), material)))
  return Object.fromEntries(metas.map((m, i) => [m.name, all[i]])) as Record<'mother' | 'girl' | 'boy' | 'small', Person>
}
