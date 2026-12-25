// Contact sheet of film frames. usage: node stills.mjs out.jpg layout w h samples t1 t2 ...
import { chromium } from 'playwright-core'
import sharp from 'sharp'
const [out, layout, w, h, n, ...ts] = process.argv.slice(2)
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] })
const p = await b.newPage({ viewport: { width: +w, height: +h } })
p.on('console', m => /error|warn/.test(m.type()) && console.log(m.text().slice(0, 300))); p.on('pageerror', e => console.log(e.message))
await p.goto(`http://localhost:5199/tools/film/index.html?layout=${layout}&w=${w}&h=${h}`)
await p.waitForFunction(() => document.title === 'ready', null, { timeout: 40000 })
const tiles = [], cols = +w > +h ? 3 : 6
for (const [i, t] of ts.entries()) {
  const t0 = Date.now()
  const d = await p.evaluate(([t, n]) => { film.render(t, n); return document.getElementById('c').toDataURL('image/jpeg', .92) }, [+t, +n])
  if (i < 2) console.log('ms/frame', Date.now() - t0)
  tiles.push({ input: Buffer.from(d.split(',')[1], 'base64'), left: (i % cols) * +w, top: Math.floor(i / cols) * +h })
}
await sharp({ create: { width: cols * +w, height: Math.ceil(ts.length / cols) * +h, channels: 3, background: '#000' } }).composite(tiles).jpeg({ quality: 85 }).toFile(out)
await b.close()
