// Downloads CC0 surface textures from polyhaven.com, resized for the web.
import fs from 'node:fs/promises'
import sharp from 'sharp'
const out = new URL('./film/assets/textures/', import.meta.url)
await fs.mkdir(out, { recursive: true })
const UA = { headers: { 'User-Agent': 'recipe-app-build' } }
await Promise.all(Object.entries({ floor: 'herringbone_parquet', oak: 'oak_veneer_01', marble: 'marble_01', plaster: 'beige_wall_001' }).map(async ([n, id]) => {
  const r = await fetch('https://api.polyhaven.com/files/' + id, UA); if (!r.ok) return console.log(id, r.status)
  const j = await r.json()
  for (const [k, key] of [['d', 'Diffuse'], ['n', 'nor_gl'], ['r', 'Rough']]) {
    const f = j[key]?.['1k']?.jpg; if (!f) { console.log(id, 'no', key); continue }
    const b = await sharp(Buffer.from(await (await fetch(f.url, UA)).arrayBuffer())).resize(k === 'd' ? 1024 : 512).webp({ quality: 74 }).toBuffer()
    await fs.writeFile(new URL(`${n}_${k}.webp`, out), b); console.log(n, k, b.length >> 10)
  }
}))
