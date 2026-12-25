// Downloads the chosen photos, crops nothing but edges, and writes src/data/photos.json with full attribution.
// usage: node photo-get.mjs <candidates folder> <choices.json>   choices: { dish: ["pc"|"ph", index, "focus x% y%"?, [left,top,width,height as fractions]?] }
import fs from 'node:fs/promises'
import sharp from 'sharp'
const [dir, choices] = process.argv.slice(2)
const out = new URL('../public/food/', import.meta.url), json = new URL('../src/data/photos.json', import.meta.url)
await fs.mkdir(out, { recursive: true })
const db = JSON.parse(await fs.readFile(json, 'utf8')), pick = JSON.parse(await fs.readFile(choices, 'utf8'))
const UA = { headers: { 'User-Agent': 'recipe-photo-picker/1.0' } }, sleep = ms => new Promise(r => setTimeout(r, ms))
const force = process.argv[4]?.split(',') ?? []
const grab = async u => { for (let k = 0; k < 5; k++) { try { const r = await fetch(u, UA); if (r.status !== 429) return r } catch { } await sleep(4000) } return { ok: false, status: 'timeout' } }
for (const [id, [set, file, i, focus, crop]] of Object.entries(pick)) {
  const p = JSON.parse(await fs.readFile(`${dir}/${set}/${file}.json`, 'utf8'))[i]
  if (db[id]?.page === p.page && !force.includes(id)) continue
  let url = p.url
  if (p.source === 'commons' && p.w > 2000) url = p.thumb.split('?')[0].replace(/\/\d+px-/, '/1920px-')
  let r = await grab(url)
  if (!r.ok && url !== p.url) r = await grab(p.url)
  if (!r.ok) { console.log('FAILED', id, r.status, url); continue }
  let img = sharp(Buffer.from(await r.arrayBuffer())).rotate()
  if (crop) { const b = await img.toBuffer(), m = await sharp(b).metadata(); img = sharp(b).extract({ left: Math.round(crop[0] * m.width), top: Math.round(crop[1] * m.height), width: Math.round(crop[2] * m.width), height: Math.round(crop[3] * m.height) }) }
  const o = await img.resize(1400, 1200, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 80 }).toBuffer({ resolveWithObject: true })
  await fs.writeFile(new URL(id + '.webp', out), o.data)
  const lic = p.source === 'commons' ? p.license : (p.license.startsWith('cc0') ? 'CC0' : p.license.startsWith('pdm') ? 'Public domain' : 'CC ' + p.license.toUpperCase().trim())
  db[id] = { src: `./food/${id}.webp`, ...(focus && { focus }), title: p.title.replace(/^File:/, '').replace(/\.jpe?g$/i, ''), author: p.author || 'Unknown', license: lic, licenseUrl: p.licenseUrl, page: p.page }
  console.log(id, `${o.info.width}x${o.info.height}`, o.data.length >> 10, 'KB |', p.title, '|', lic)
  await fs.writeFile(json, JSON.stringify(db, null, 1)); await sleep(1200)
}
