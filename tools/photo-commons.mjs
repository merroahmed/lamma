// Lists openly licensed photos from Wikimedia Commons categories and builds a numbered contact sheet per dish.
// usage: node photo-commons.mjs outDir "id=Category name|Other category" ...
import fs from 'node:fs/promises'
import sharp from 'sharp'
const [out, ...qs] = process.argv.slice(2)
await fs.mkdir(out, { recursive: true })
const UA = { headers: { 'User-Agent': 'recipe-photo-picker/1.0' } }
const sleep = ms => new Promise(r => setTimeout(r, ms))
const ok = /^(cc0|cc by|public domain|pd)/i
const strip = s => (s || '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()
const get = async u => { for (let i = 0; i < 3; i++) { const r = await fetch(u, UA); if (r.ok) return r; await sleep(1000 * (+r.headers.get('retry-after') || 3)) } throw new Error('unavailable') }
const api = async u => { for (let i = 0; i < 4; i++) { const t = await (await get(u)).text(); if (t[0] === '{' && !/"error"/.test(t.slice(0, 12))) return JSON.parse(t); await sleep(20000) } throw new Error('busy') }
for (const q of qs) {
  const [id, cats] = q.split('=')
  const list = []
  for (const c of cats.split('|')) {
    try {
      const wiki = /^(en|ar|fr|de|tr):/.exec(c)
      const gen = wiki ? { generator: 'images', titles: c.slice(3), gimlimit: 50, redirects: 1 } : { generator: 'categorymembers', gcmtitle: 'Category:' + c, gcmtype: 'file', gcmlimit: 50 }
      const u = `https://${wiki ? wiki[1] + '.wikipedia' : 'commons.wikimedia'}.org/w/api.php?` + new URLSearchParams({ action: 'query', format: 'json', maxlag: '5', ...gen, prop: 'imageinfo', iiprop: 'url|size|extmetadata', iiextmetadatafilter: 'LicenseShortName|LicenseUrl|Artist', iiurlwidth: 330 })
      const j = await api(u)
      if (j.error) console.log(id, j.error.code)
      for (const p of Object.values(j.query?.pages || {})) {
        const i = p.imageinfo?.[0]; if (i) i.url = i.url.split('?')[0]; if (!i || list.some(x => x.url === i.url) || i.width < 1000 || !/\.jpe?g$/i.test(i.url) || !ok.test(i.extmetadata.LicenseShortName?.value || '')) continue
        list.push({ title: p.title, url: i.url, thumb: i.thumburl, page: i.descriptionurl, w: i.width, h: i.height, license: i.extmetadata.LicenseShortName.value, licenseUrl: i.extmetadata.LicenseUrl?.value, author: strip(i.extmetadata.Artist?.value), source: 'commons' })
      }
    } catch (e) { console.log(id, c, e.message) }
    await sleep(4000)
  }
  const pick = list.slice(0, 24), tiles = []
  for (const [i, p] of pick.entries()) {
    try {
      const b = await sharp(Buffer.from(await (await get(p.thumb)).arrayBuffer())).resize(240, 180, { fit: 'cover' }).composite([{ input: Buffer.from(`<svg width="34" height="26"><rect width="34" height="26"/><text x="4" y="20" font-size="18" fill="#fff">${i}</text></svg>`), left: 0, top: 0 }]).png().toBuffer()
      tiles.push({ input: b, left: (i % 6) * 240, top: Math.floor(i / 6) * 180 })
    } catch { }
    await sleep(250)
  }
  await fs.writeFile(`${out}/${id}.json`, JSON.stringify(pick, null, 1))
  if (tiles.length) await sharp({ create: { width: 1440, height: 180 * Math.ceil(pick.length / 6), channels: 3, background: '#fff' } }).composite(tiles).jpeg({ quality: 75 }).toFile(`${out}/${id}.jpg`)
  console.log(id, pick.length, tiles.length)
}
