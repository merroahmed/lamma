// usage: node ui.mjs out.png path w h [js to run first] [full]
import { chromium } from 'playwright-core'
const [out, path = '/', w = 1440, h = 900, js = '', full = ''] = process.argv.slice(2)
const b = await chromium.launch({ channel: 'chrome' }), p = await b.newPage({ viewport: { width: +w, height: +h } })
p.on('console', m => m.type() === 'error' && console.log('console:', m.text().slice(0, 300))); p.on('pageerror', e => console.log('page:', e.message.slice(0, 300)))
await p.addInitScript(() => sessionStorage.setItem('lamma:intro', '1'))
await p.goto((process.env.BASE || 'http://localhost:5199') + '/#' + path); await p.waitForSelector('h1'); if (js) console.log(await p.evaluate(js)); await p.waitForTimeout(1500)
await p.screenshot({ path: out, fullPage: !!full }); await b.close()
