// Makes the files the site serves from the full-quality renders. usage: node shrink.mjs <folder with intro-wide.mp4 and intro-tall.mp4>
import { chromium } from 'playwright-core'
import http from 'node:http'; import fs from 'node:fs'
const src = process.argv[2], pub = new URL('../../public/film/', import.meta.url)
const srv = http.createServer((q, r) => { const b = fs.readFileSync(src + q.url), m = /bytes=(\d+)-(\d*)/.exec(q.headers.range || ''), a = m ? +m[1] : 0, z = m && m[2] ? Math.min(+m[2], b.length - 1) : b.length - 1; r.writeHead(m ? 206 : 200, { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-expose-headers': '*', 'accept-ranges': 'bytes', 'content-length': z - a + 1, 'content-range': `bytes ${a}-${z}/${b.length}` }); r.end(q.method === 'OPTIONS' ? '' : b.subarray(a, z + 1)) }).listen(5196)
const b = await chromium.launch({ channel: 'chrome' })
for (const layout of ['wide', 'tall']) for (const [kind, rate] of [['webm', 1.6e6], ['mp4', 2.1e6]]) {
  const p = await b.newPage(); p.setDefaultTimeout(0); p.on('pageerror', e => console.log(e.message)); await p.goto('http://localhost:5198/tools/film/shrink.html'); await p.waitForFunction(() => document.title === 'ready')
  const t = Date.now(), d = Buffer.from(await p.evaluate(a => shrink(...a), [`http://localhost:5196/intro-${layout}.mp4`, kind, rate]), 'base64')
  fs.writeFileSync(new URL(`intro-${layout}.${kind}`, pub), d); console.log(layout, kind, (d.length / 1e6).toFixed(2) + 'MB', (Date.now() - t) / 1000 | 0, 's'); await p.close()
}
await b.close(); srv.close()
