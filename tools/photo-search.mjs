// Finds openly licensed photo candidates through Openverse (CC BY, CC BY-SA, CC0, public domain)
// and builds a numbered contact sheet per dish so a person can pick one that really shows it.
// usage: node photo-search.mjs outDir "id=query" ...
import fs from 'node:fs/promises'
import sharp from 'sharp'
const [out, ...qs] = process.argv.slice(2)
await fs.mkdir(out, { recursive: true })
const UA = { headers: { 'User-Agent': 'recipe-photo-picker/1.0' } }
let fails = 0
const sleep = ms => new Promise(r => setTimeout(r, ms))
for (const q of qs) {
  const [id, query] = q.split('=')
  const t0 = Date.now()
  try {
    const u = 'https://api.openverse.org/v1/images/?' + new URLSearchParams({ q: query, license: 'by,by-sa,cc0,pdm', page_size: 20 })
    const r = await fetch(u, UA)
    if (!r.ok) { console.log(id, r.status, r.headers.get("retry-after")); await sleep(20000); qs.push(q); if (++fails > 25) break; continue }
    const list = (await r.json()).results.filter(p => (p.width || 0) >= 900 || p.source === 'flickr').slice(0, 18)
      .map(p => ({ title: p.title, url: p.url, thumb: p.source === 'flickr' ? p.url.replace(/(_[a-z])?\.jpg$/, '_n.jpg') : p.thumbnail, page: p.foreign_landing_url, w: p.width, h: p.height, license: p.license + ' ' + (p.license_version || ''), licenseUrl: p.license_url, author: p.creator, source: p.source }))
    const tiles = (await Promise.all(list.map(async (p, i) => {
      try {
        const x = await fetch(p.thumb, UA); if (!x.ok) return
        const b = await sharp(Buffer.from(await x.arrayBuffer())).resize(240, 180, { fit: 'cover' }).composite([{ input: Buffer.from(`<svg width="34" height="26"><rect width="34" height="26"/><text x="4" y="20" font-size="18" fill="#fff">${i}</text></svg>`), left: 0, top: 0 }]).png().toBuffer()
        return { input: b, left: (i % 6) * 240, top: Math.floor(i / 6) * 180 }
      } catch { }
    }))).filter(Boolean)
    await fs.writeFile(`${out}/${id}.json`, JSON.stringify(list, null, 1))
    if (tiles.length) await sharp({ create: { width: 1440, height: 540, channels: 3, background: '#fff' } }).composite(tiles).jpeg({ quality: 75 }).toFile(`${out}/${id}.jpg`)
    console.log(id, list.length)
  } catch (e) { console.log(id, e.message) }
  await sleep(Math.max(0, 7000 - (Date.now() - t0)))
}
