// Plays the real intro in Chrome and photographs it on the way. usage: node intro-check.mjs outPrefix w h
import { chromium } from 'playwright-core'
import sharp from 'sharp'
const [out, w = 1440, h = 810] = process.argv.slice(2)
const b = await chromium.launch({ channel: 'chrome' }), p = await b.newPage({ viewport: { width: +w, height: +h } })
p.on('pageerror', e => console.log('page:', e.message)); p.on('console', m => m.type() === 'error' && console.log(m.text()))
await p.goto((process.env.BASE || 'http://localhost:5199') + '/#/')
await p.waitForFunction(() => document.querySelector('video')?.currentTime > .1, null, { timeout: 20000 })
const tiles = [], cols = +w > +h ? 4 : 8, tw = +w > +h ? 480 : 240, th = Math.round(tw * h / w)
for (const t of [.9, 1.8, 2.9, 3.85, 4.6, 5.5, 6.6, 7.4, 8.4, 9.2, 9.9, 10.8, 11.8, 12.3]) {
  await p.waitForFunction(t => (document.querySelector('video')?.currentTime ?? 99) >= t, t, { timeout: 40000 })
  const v = await p.evaluate(() => document.querySelector('video')?.currentTime); tiles.push({ t: v, b: await p.screenshot() })
}
await p.waitForSelector('video', { state: 'detached', timeout: 15000 }); await p.waitForTimeout(250); tiles.push({ t: 'done+.25', b: await p.screenshot() }); await p.waitForTimeout(1700); tiles.push({ t: 'settled', b: await p.screenshot() })
console.log(tiles.map(x => typeof x.t === 'number' ? x.t.toFixed(1) : x.t).join(' '), await p.evaluate(() => JSON.stringify({ focus: document.activeElement.id, overflow: document.documentElement.style.overflow })))
const comp = await Promise.all(tiles.map(async (x, i) => ({ input: await sharp(x.b).resize(tw, th).toBuffer(), left: (i % cols) * tw, top: Math.floor(i / cols) * th })))
await sharp({ create: { width: cols * tw, height: Math.ceil(tiles.length / cols) * th, channels: 3, background: '#888' } }).composite(comp).jpeg({ quality: 85 }).toFile(out); await b.close()
