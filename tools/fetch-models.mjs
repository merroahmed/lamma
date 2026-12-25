// Downloads CC0 models from polyhaven.com and shrinks their textures for the web.
import fs from 'node:fs/promises'
import sharp from 'sharp'
const out = new URL('./film/assets/models/', import.meta.url)
const want = { lemon: 512, yellow_onion: 512, food_pomegranate_01: 512, bananas: 512, food_apple_01: 512, food_lime_01: 256, wooden_cutting_board: 512, brass_pot_01: 512, pot_enamel_01: 512, potted_plant_04: 512, wooden_bowl_01: 512, bar_chair_round_01: 512, food_avocado_01: 512, sweet_potato: 512 }
const UA = { headers: { 'User-Agent': 'recipe-app-build' } }
await Promise.all(Object.entries(want).map(async ([m, size]) => {
  const j = await (await fetch('https://api.polyhaven.com/files/' + m, UA)).json()
  const g = j.gltf['1k'].gltf
  const doc = await (await fetch(g.url, UA)).json()
  let total = 0
  for (const img of doc.images) {
    const b = Buffer.from(await (await fetch(g.include[img.uri].url, UA)).arrayBuffer())
    const name = `${m}_${/diff/.test(img.uri) ? 'd' : /nor/.test(img.uri) ? 'n' : 'r'}${doc.images.indexOf(img)}.webp`
    const o = await sharp(b).resize(size).webp({ quality: 78 }).toBuffer()
    await fs.writeFile(new URL(name, out), o); img.uri = name; img.mimeType = 'image/webp'; total += o.length
  }
  for (const b of doc.buffers) {
    const d = Buffer.from(await (await fetch(g.include[b.uri].url, UA)).arrayBuffer())
    b.uri = m + '.bin'; await fs.writeFile(new URL(b.uri, out), d); total += d.length
  }
  await fs.writeFile(new URL(m + '.gltf', out), JSON.stringify(doc))
  const acc = doc.meshes.flatMap(x => x.primitives.map(p => doc.accessors[p.indices].count / 3)).reduce((a, b) => a + b, 0)
  console.log(m, Math.round(total / 1024) + 'KB', acc, 'tris')
}))
