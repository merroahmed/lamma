// Renders the intro film. usage: node render.mjs wide|tall|extras   (needs the server from film/vite.config.ts)
import { chromium } from 'playwright-core'
import sharp from 'sharp'
import fs from 'node:fs'
const mode = process.argv[2], pub = new URL('../../public/film/', import.meta.url)
fs.mkdirSync(pub, { recursive: true })
const conf = { wide: [1600, 900, 24, 3.2e6], tall: [720, 1280, 24, 2.4e6] }
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] })
const open = async (layout, w, h, n = 24, rate = 3e6) => {
  const p = await b.newPage({ viewport: { width: w, height: h } }); p.setDefaultTimeout(0)
  p.on('pageerror', e => console.log(e.message))
  await p.goto(`http://localhost:${process.env.PORT || 5198}/tools/film/render.html?layout=${layout}&w=${w}&h=${h}&n=${n}&rate=${rate}`)
  await p.waitForFunction(() => document.title === 'ready', null, { timeout: 60000 }); return p
}
if (conf[mode]) {
  const t = Date.now(), p = await open(mode, ...conf[mode])
  const iv = setInterval(async () => console.log(((await p.evaluate(() => window.done)) * 100 | 0) + '%', ((Date.now() - t) / 1000 | 0) + 's'), 30000)
  const buf = Buffer.from(await p.evaluate(() => go()), 'base64'); clearInterval(iv)
  fs.writeFileSync(new URL(`intro-${mode}.mp4`, pub), buf); console.log(mode, (buf.length / 1e6).toFixed(1) + 'MB', (Date.now() - t) / 1000 | 0, 's')
} else {
  const tracks = {}
  for (const [l, [w, h]] of Object.entries(conf)) {
    const p = await open(l, w, h); tracks[l] = await p.evaluate(() => track())
    for (const [i, t] of [5, 12.3, 20.2].entries()) await sharp(Buffer.from(await p.evaluate(t => still(t, 40), t), 'base64')).webp({ quality: 80 }).toFile(new URL(`still-${l}-${i + 1}.webp`, pub).pathname.slice(1))
    if (l === 'wide') for (const row of [0, 1, 2]) for (const [s, n] of [[-1, 'l'], [1, 'r']])
      await sharp(Buffer.from(await p.evaluate(a => shelf(...a), [row, s, 2000, 1400]), 'base64')).resize(1000).webp({ quality: 84, alphaQuality: 90 }).toFile(new URL(`shelf-${row}${n}.webp`, pub).pathname.slice(1))
    await p.close()
  }
  fs.mkdirSync(new URL('../../src/intro/', import.meta.url), { recursive: true })
  fs.writeFileSync(new URL('../../src/intro/track.json', import.meta.url), JSON.stringify(tracks)); console.log('extras done')
}
await b.close()
