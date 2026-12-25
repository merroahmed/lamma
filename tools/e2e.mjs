// Full walk through the app in Chrome. usage: BASE=http://... node e2e.mjs
import { chromium } from 'playwright-core'
const base = process.env.BASE || 'http://localhost:5199', S = process.argv[2]
const b = await chromium.launch({ channel: 'chrome' }); let bad = 0
const ok = (c, m) => { console.log(c ? 'ok  ' : 'FAIL', m); if (!c) bad++ }
const page = async (opt = {}, skipIntro = true) => { const c = await b.newContext({ viewport: { width: 1440, height: 900 }, ...opt }); const p = await c.newPage(); p.setDefaultTimeout(15000); p.on('pageerror', e => ok(false, 'page error ' + e.message)); p.on('console', m => m.type() === 'error' && ok(false, 'console ' + m.text())); if (skipIntro) await p.addInitScript(() => sessionStorage.setItem('lamma:intro', '1')); await p.goto(base + '/#/'); return p }
const guard = (n, f) => async () => { try { await f() } catch (e) { ok(false, `${n}: ${e.message.split('\n')[0]}`) } }
const btn = (p, name, exact = true) => p.getByRole('button', { name, exact }).filter({ visible: true })
const inView = (p, sel) => p.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return r.top >= -5 && r.top < innerHeight }, sel)

const jobs = [
  guard('intro', async () => {
    const p = await page({}, false)
    await btn(p, 'تخطي المقدمة').waitFor(); ok(await p.evaluate(() => getComputedStyle(document.documentElement).overflowY === 'hidden'), 'page is locked behind the intro')
    await btn(p, 'شغّلي الصوت').click(); ok(await p.evaluate(() => !document.querySelector('video').muted), 'sound button unmutes'); await btn(p, 'اقفلي الصوت').click()
    await btn(p, 'تخطي المقدمة').click(); await p.waitForSelector('video', { state: 'detached' }); ok(await p.getByRole('heading', { level: 1 }).isVisible(), 'skip opens the site')
    await p.waitForTimeout(200); ok(await p.evaluate(() => document.activeElement.id === 'main'), 'focus moves to the page')
    await btn(p, 'يلا نختار الأكلة').click(); await p.waitForTimeout(1300); ok(await inView(p, '#discover'), 'hero button scrolls to discovery')
    await p.reload(); await p.waitForTimeout(600); ok(!(await p.locator('video').count()), 'intro does not repeat in the same visit')
    await btn(p, 'شوفي المقدمة تاني').click(); await p.waitForSelector('video'); await p.keyboard.press('Escape'); await p.waitForSelector('video', { state: 'detached' }); ok(true, 'replay works and Escape skips')
    await p.goto(base + '/#/recipe/koshari'); ok(!(await p.locator('video').count()), 'a recipe link opens directly')
  }),
  guard('reduced motion', async () => {
    const p = await page({ reducedMotion: 'reduce' }, false)
    await p.getByRole('dialog').waitFor(); ok(!(await p.locator('video').count()) && await p.getByRole('dialog').locator('img').count() === 3, 'reduced motion shows three stills, no film')
    ok(await p.getByText('هتتغدوا إيه النهارده يا حبايبي؟').isVisible() && await p.getByText('اعملي أي حاجة حلوة!').isVisible(), 'the dialogue is there as text')
    if (S) await p.screenshot({ path: S + '/rm.png' }); await btn(p, 'افتحي التلاجة').click(); await p.waitForTimeout(200); ok(!(await p.getByRole('dialog').count()), 'storyboard opens the site')
    ok(await p.evaluate(() => document.getAnimations().filter(a => a.playState === 'running').length === 0), 'nothing is animating')
  }),
  guard('film failure', async () => {
    const c = await b.newContext(), p = await c.newPage(); await p.route('**/film/intro-*', r => r.abort()); await p.goto(base + '/#/')
    await btn(p, 'افتحي التلاجة').waitFor(); ok(true, 'if the film cannot load, the storyboard takes over')
  }),
  guard('matching', async () => {
    const p = await page()
    const side = await p.getByRole('region', { name: 'مكوناتك' }).boundingBox(), res = await p.getByRole('status').first().boundingBox(); ok(side.x + side.width < 720 && res.x + res.width > 720, 'ingredients on the left, results on the right')
    await btn(p, 'RUN', false).click(); ok(await p.getByRole('alert').isVisible(), 'RUN with nothing picked explains itself')
    const search = p.getByRole('searchbox'); await search.fill('ارز'); await btn(p, 'رز مصري').click(); await search.fill('قوطة'); await search.press('Enter'); ok(await btn(p, 'شيلي طماطم').isVisible(), 'search finds other spellings and Enter adds')
    await search.fill('زرافة'); ok(await p.getByText('مفيش مكون بالاسم ده').isVisible(), 'unknown ingredient has an empty state'); await search.fill('')
    await btn(p, 'شيلي رز مصري').click(); ok(await btn(p, 'رز مصري').getAttribute('aria-pressed') === 'false', 'tag removes the ingredient')
    for (const n of ['بصل', 'توم', 'بيض', 'فلفل رومي', 'كمون', 'دقيق', 'بقدونس', 'زبدة', 'رز مصري', 'شعرية', 'لبن']) await btn(p, n).click()
    await btn(p, 'RUN', false).click(); await p.waitForTimeout(400)
    const heads = await p.locator('main h3').allTextContents(); ok(['كل حاجة عندك', 'ناقصك حاجة أو اتنين', 'تتعمل ببدايل'].every((t, i) => heads.filter(h => /كل حاجة|ناقصك|ببدايل/.test(h))[i]?.includes(t)), 'three groups in order')
    const sec = t => p.locator('main section section', { has: p.getByRole('heading', { name: t }) }); ok(await sec(/كل حاجة/).getByRole('link', { name: 'شكشوكة' }).count() === 1, 'shakshuka is fully covered'); ok(/بدل سمنة: زبدة/.test(await sec(/ببدايل/).innerText()), 'butter replaces ghee in rice')
    const scores = await sec(/ناقصك/).locator('article').evaluateAll(a => a.map(x => { const m = x.innerText.match(/عندك (\S+) من (\S+)/); const n = s => +[...s].map(c => '٠١٢٣٤٥٦٧٨٩'.indexOf(c)).join(''); return n(m[1]) / n(m[2]) })); ok(scores.length > 0 && scores.every((x, i) => !i || x <= scores[i - 1] + .15), 'best match first ' + scores.map(x => x.toFixed(2)))
    await p.getByLabel('نوع الوجبة').selectOption('dessert'); await p.waitForTimeout(150); ok(!(await p.locator('article').filter({ hasText: 'شكشوكة' }).count()) , 'meal filter'); await p.getByLabel('الوقت كله').selectOption('61'); await p.getByLabel('الصعوبة').selectOption('3'); ok(await p.getByText('الفلاتر خبّت النتايج').isVisible(), 'filtered-out empty state'); await btn(p, 'شيلي الفلاتر').click(); ok(await sec(/كل حاجة/).isVisible(), 'filters reset')
    await p.getByRole('combobox', { name: 'المكونات' }).selectOption('full'); ok(!(await sec(/ناقصك/).count()), 'availability filter'); await p.getByRole('combobox', { name: 'المكونات' }).selectOption('')
    await p.getByLabel('الترتيب').selectOption('name'); const names = await sec(/ناقصك/).locator('article h3').allTextContents(); ok(names.join() === [...names].sort((a, z) => a.localeCompare(z, 'ar')).join(), 'sort by name')
    await btn(p, 'طماطم').click(); ok(await p.getByText('حدّثي النتايج').filter({ visible: true }).isVisible(), 'RUN says results are out of date')
    await btn(p, 'امسحي الكل').click(); for (const n of ['قرفة']) await btn(p, n).click(); await btn(p, 'RUN', false).click(); ok(await p.getByText('لسه مش كفاية').isVisible(), 'not-enough empty state')
  }),
  guard('recipe', async () => {
    const p = await page(); await btn(p, 'بيض').click(); await btn(p, 'طماطم').click()
    await btn(p, 'اعرضي باقي', false).click(); await p.getByRole('link', { name: 'شكشوكة' }).first().click(); await p.getByRole('heading', { level: 1, name: 'شكشوكة' }).waitFor(); ok(p.url().endsWith('/recipe/shakshuka'), 'card opens its page')
    const q = id => p.locator(`[data-qty=${id}]`).innerText(); ok(await q('egg') === '٤ بيضات' && await q('oil') === 'معلقتين كبار', 'original amounts')
    await btn(p, 'فرد واحد').click(); ok(await q('egg') === 'بيضتين' && await q('oil') === 'معلقة كبيرة' && await q('onion') === 'نص بصلة', 'halved for one'); await btn(p, '٨ أفراد').click(); ok(await q('egg') === '١٦ بيضة' && await q('oil') === 'نص كوباية', 'for eight: ' + await q('oil')); await btn(p, 'زودي فرد').click(); ok(/٩ أفراد/.test(await p.locator('output').innerText()), 'stepper'); await btn(p, '٤ أفراد').click()
    await btn(p, 'ضيفي الناقص للمشتريات', false).click(); ok(await p.getByText('اتضافت لقائمة المشتريات').isVisible(), 'missing items go to the list')
    await btn(p, 'ضيفيها للمفضلة').click(); ok(await btn(p, 'في المفضلة').isVisible(), 'favourite on')
    const steps = p.locator('ol label'), n = await steps.count(); for (let i = 0; i < 3; i++) await steps.nth(i).click()
    ok(await p.getByRole('progressbar').getAttribute('aria-valuenow') === '3', 'progress counts'); await p.goto(base + '/#/favorites'); ok(await p.getByRole('link', { name: 'شكشوكة' }).isVisible(), 'favourites page lists it')
    await p.goto(base + '/#/recipe/shakshuka'); await p.reload(); ok(await p.locator('ol input:checked').count() === 3 && await q('egg') === '٨ بيضات', 'progress and servings survive leaving'); await btn(p, 'ابدئي من الأول').click(); ok(await p.locator('ol input:checked').count() === 0, 'reset')
    await steps.nth(0).locator('input').focus(); await p.keyboard.press('Space'); ok(await p.locator('ol input:checked').count() === 1, 'steps work from the keyboard')
    for (let i = 1; i < n; i++) { await steps.nth(i).click(); ok(await p.getByRole('progressbar').getAttribute('aria-valuenow') === String(i + 1), `step ${i + 1} of ${n}`) }
    ok(await p.getByText('بالهنا والشفا! عملتي الأكلة بنجاح.').isVisible(), 'completion message'); ok(await p.getByRole('heading', { name: 'عملتي الأكلة؟ قولي لنا رأيك بصراحة!' }).isVisible(), 'review prompt')
    await btn(p, 'ابعتي رأيك').click(); ok(/النجوم/.test(await p.getByRole('alert').innerText()), 'rating is required'); await p.getByRole('radio', { name: /٤ نجوم/ }).check(); await btn(p, 'ابعتي رأيك').click(); ok(/تاني/.test(await p.getByRole('alert').innerText()), 'would-repeat is required')
    if (S) await p.screenshot({ path: S + '/review.png' }); await p.getByText('أيوه').click(); await p.getByRole('textbox').fill('محتاجة شطة'); await btn(p, 'ابعتي رأيك').click(); ok(await p.getByText('محفوظ على الجهاز ده بس.').isVisible(), 'review saved, and says where')
    await p.reload(); ok(await p.getByText('محتاجة شطة').isVisible(), 'review survives reload')
    await p.goto(base + '/#/shopping'); ok(await p.getByText(/لـشكشوكة \(٤ أفراد\)/).first().isVisible(), 'list shows scaled amounts'); if (S) await p.screenshot({ path: S + '/shop.png' })
    await p.getByRole('textbox').fill('مناديل'); await btn(p, 'ضيفي').click(); ok(await p.getByText('مناديل').isVisible(), 'custom item'); await p.getByRole('checkbox', { name: /بصل/ }).check(); await btn(p, 'ضيفي اللي اشتريتيه لمكوناتك').click(); ok(!(await p.getByRole('checkbox', { name: /بصل/ }).count()) && await p.evaluate(() => JSON.parse(localStorage['lamma:v1']).picked.includes('onion')), 'bought items join the pantry')
    await btn(p, 'شيلي مناديل').click(); ok(!(await p.getByText('مناديل').count()), 'remove item')
    await p.getByRole('navigation', { name: 'القائمة الرئيسية' }).getByRole('button', { name: 'اختار مكوناتك' }).click(); await p.waitForTimeout(900); ok(await inView(p, '#discover'), 'nav from another page lands on discovery'); ok(await p.getByRole('heading', { name: 'شوفتيهم قريب' }).count() === 1, 'recently viewed')
    await p.goto(base + '/#/recipe/toString'); ok(await p.getByText('الصفحة دي مش موجودة').isVisible(), 'unknown recipe'); await p.goto(base + '/#/credits'); ok(await p.locator('main li').count() === 28, 'credits list every photo')
  }),
  ...[[360, 740], [390, 844], [768, 1024], [1024, 768], [1280, 720], [1920, 1080]].map(([w, h]) => guard(`${w}px`, async () => {
    const p = await page({ viewport: { width: w, height: h }, hasTouch: w < 1024 }); const over = []
    for (const r of ['/', '/recipe/mahshi', '/favorites', '/shopping', '/credits']) { await p.goto(base + '/#' + r); await p.waitForTimeout(350); const x = await p.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - innerWidth); if (x > 0) over.push(r + ':' + x) }
    ok(!over.length, `no sideways scroll at ${w}px ${over}`)
    if (w < 1024) { await p.goto(base + '/#/'); await p.getByRole('navigation', { name: w < 768 ? 'التنقل السريع' : 'القائمة الرئيسية' }).getByRole('button').click(); await p.waitForTimeout(900); await btn(p, 'اختاري مكوناتك').click(); await btn(p, 'بيض').click(); await btn(p, 'بصل').click(); await btn(p, 'RUN', false).click(); await p.waitForTimeout(1200); ok(!(await btn(p, 'طماطم').count()) && await inView(p, 'main [role=status]'), `pantry folds and results show at ${w}px`); if (S) await p.screenshot({ path: `${S}/run-${w}.png` }) }
  })),
]
// A few at a time, or a slow machine times out on load
await Promise.all([0, 1, 2].map(async () => { while (jobs.length) await jobs.shift()() }))
console.log(bad ? `${bad} FAILED` : 'all passed'); await b.close(); process.exit(bad ? 1 : 0)
