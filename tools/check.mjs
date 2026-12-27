// Opens every page of the site in Chrome and checks it: node tools/check.mjs (about half a minute).
// Structure, links, languages, fonts, widths from 320 to 1440, language choice, and the parts you can handle.
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, resolve, sep } from 'node:path';
import { chromium } from './stage.mjs';
import { LANGS, PAGES, SITE } from './build.mjs';

const root = resolve(import.meta.dirname, '..'), base = new URL(SITE).pathname;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.avif': 'image/avif', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
const problems = [];
const fail = (where, what) => problems.push(`${where}: ${what}`);

const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  let file = resolve(root, '.' + sep + (path.startsWith(base) ? path.slice(base.length) : 'missing'));
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  const found = existsSync(file);
  if (!found) file = join(root, '404.html');
  res.writeHead(found ? 200 : 404, { 'Content-Type': TYPES[extname(file)] ?? 'text/plain' });
  createReadStream(file).pipe(res);
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const origin = `http://127.0.0.1:${server.address().port}`, url = origin + base;
const browser = await chromium.launch({ executablePath: process.env.HB_BROWSER ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe' });

/** A page that reports its own errors and missing files, and refuses to leave the site. */
async function open(where, options = {}) {
  const context = await browser.newContext({ locale: 'en-US', viewport: { width: 1280, height: 800 }, ...options });
  const page = await context.newPage();
  page.on('pageerror', error => fail(where, error.message));
  page.on('console', message => { if (message.type() === 'error' && !where.startsWith('404')) fail(where, message.text()); });
  page.on('request', request => { if (!request.url().startsWith(origin) && !request.url().startsWith('data:')) fail(where, 'asks another site for ' + request.url()); });
  page.on('response', response => { if (response.status() >= 400 && !where.startsWith('404')) fail(where, `${response.status()} ${response.url()}`); });
  return page;
}

const ids = {}, links = [], anchors = {};

async function checkPage([lang, dir], path) {
  const where = `${lang} ${path || 'home'}`, page = await open(where, { reducedMotion: 'reduce' });
  await page.goto(url + dir + path + (dir || path ? '' : '?lang=en'));
  const found = await page.evaluate(async () => {
    for (const image of document.images) image.loading = 'eager';
    const broken = [];
    await Promise.all(Array.from(document.images, image => image.decode().catch(() => broken.push(image.currentSrc || image.src))));
    await document.fonts.ready;
    const all = selector => Array.from(document.querySelectorAll(selector));
    return {
      broken, lang: document.documentElement.lang, title: document.title,
      description: document.querySelector('meta[name=description]')?.content,
      ids: all('[id]').map(e => e.id),
      labels: all('[aria-labelledby], [aria-controls]').map(e => e.getAttribute('aria-labelledby') ?? e.getAttribute('aria-controls')),
      noAlt: all('img:not([alt])').length, h1: all('h1').length,
      canonical: document.querySelector('link[rel=canonical]').href,
      alternates: Object.fromEntries(all('link[rel=alternate]').map(e => [e.hreflang, e.href])),
      menu: all('.language-options a').map(e => [e.lang, e.href, e.getAttribute('aria-current')]),
      links: all('a[href]').map(e => e.href),
      text: document.body.innerText,
      unnamed: all('a, button, summary').filter(e => !(e.textContent.trim() || e.getAttribute('aria-label'))).map(e => e.outerHTML.slice(0, 80))
    };
  });
  const is = (ok, what) => { if (!ok) fail(where, what); };
  is(!found.broken.length, 'broken pictures ' + found.broken);
  is(found.lang === lang, 'lang is ' + found.lang);
  is(found.title && found.description, 'no title or description');
  is(found.h1 === 1, found.h1 + ' h1 headings');
  is(!found.noAlt, found.noAlt + ' pictures without alt');
  is(new Set(found.ids).size === found.ids.length, 'an id is used twice');
  for (const id of found.labels) is(found.ids.includes(id), 'nothing has the id ' + id);
  is(found.canonical === SITE + dir + path, 'canonical ' + found.canonical);
  for (const [code, d] of [...LANGS, ['x-default', '']]) is(found.alternates[code] === SITE + d + path, 'alternate ' + code);
  is(found.menu.length === LANGS.length && LANGS.every(([code, d], i) => found.menu[i][0] === code && new URL(found.menu[i][1]).pathname === base + d + path), 'language menu links');
  is(found.menu.filter(m => m[2]).map(m => m[0]).join() === lang, 'language menu marks the wrong language');
  is(!/undefined|\[object|\{\w+\}|NaN/.test(found.text), 'an unfilled value in the text');
  is(!found.unnamed.length, 'unnamed ' + found.unnamed);
  ids[where] = found.ids;
  anchors[base + dir + path] = found.ids;
  links.push(...found.links.map(href => [where, href]));

  // The title face must hold every character set in it; a gap shows as a letter from another font.
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('DOM.enable');
  await cdp.send('CSS.enable');
  await page.evaluate(() => {
    for (const e of document.querySelectorAll('body *')) {
      const own = Array.from(e.childNodes).some(n => n.nodeType === 3 && n.data.trim());
      if (own && getComputedStyle(e).fontFamily.startsWith('"Hearth Title')) e.dataset.titleFace = '';
    }
  });
  const { root: doc } = await cdp.send('DOM.getDocument', { depth: 0 });
  for (const nodeId of (await cdp.send('DOM.querySelectorAll', { nodeId: doc.nodeId, selector: '[data-title-face]' })).nodeIds) {
    const { fonts } = await cdp.send('CSS.getPlatformFontsForNode', { nodeId });
    const other = fonts.filter(font => !font.isCustomFont);
    if (other.length) fail(where, `the title face lacks letters of ${(await cdp.send('DOM.getOuterHTML', { nodeId })).outerHTML.slice(0, 90)} (${other.map(f => f.familyName)}): run tools/fonts.py`);
  }

  for (const width of [320, 360, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    const wide = await page.evaluate(() => {
      const off = innerWidth, menu = document.querySelector('.languages');
      menu.open = true;
      const box = menu.querySelector('.language-options').getBoundingClientRect();
      menu.open = false;
      return {
        page: document.documentElement.scrollWidth > off, menu: box.left < 0 || box.right > off || box.bottom > 800,
        text: Array.from(document.querySelectorAll('h1, h2, h3, p, a, dt, dd, label span')).filter(e => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline' && !e.closest('.skip-link, .languages')).map(e => e.outerHTML.slice(0, 70)),
        small: Array.from(document.querySelectorAll('.button, summary, .site-footer a, .turner label, input[type=range]')).filter(e => { const r = e.getBoundingClientRect(); return r.width && r.height < 43; }).length
      };
    });
    if (wide.page) fail(where, `wider than the screen at ${width}`);
    if (wide.menu) fail(where, `the language menu leaves the screen at ${width}`);
    if (wide.text.length) fail(where, `text leaves its box at ${width}: ${wide.text[0]}`);
    if (wide.small) fail(where, `${wide.small} controls under 44 px at ${width}`);
  }
  await page.context().close();
}

const LOCALES = [['de-AT', 'de/'], ['fr-CA', 'fr/'], ['es-MX', 'es/'], ['pt-PT', 'pt-br/'], ['ja', 'ja/'], ['ko-KR', 'ko/'], ['zh-CN', 'zh/'], ['zh-TW', 'zh-hant/'], ['zh-HK', 'zh-hant/'], ['zh-Hant-SG', 'zh-hant/'], ['en-GB', ''], ['it', '']];
async function checkLocale([locale, dir]) {
  const page = await open('locale ' + locale, { locale });
  await page.goto(url + '#winter', { waitUntil: 'domcontentloaded' });
  await page.waitForURL(url + dir + '#winter', { timeout: 5000 }).catch(() => fail('locale ' + locale, 'went to ' + page.url()));
  await page.context().close();
}

async function checkHandling() {
  const page = await open('handling');
  const is = (ok, what) => { if (!ok) fail('handling', what); };
  await page.goto(url + '?lang=en');
  const state = () => page.evaluate(() => {
    const canvas = document.querySelector('.stage canvas'), pen = canvas.getContext('2d');
    return { hidden: canvas.hidden, turn: +document.querySelector('.turner').elements.turn.value, season: document.querySelector('.hero').dataset.season ?? 'summer', sum: Array.from(pen.getImageData(300, 200, 400, 200).data).filter((_, i) => i % 97 === 0).join() };
  });
  is((await state()).hidden, 'the still picture is covered before anyone touches it');
  await page.waitForTimeout(1500);
  const box = await page.locator('.stage').boundingBox();
  const drag = async by => {
    await page.mouse.move(box.x + 900, box.y + 200);
    await page.mouse.down();
    await page.mouse.move(box.x + 900 + by, box.y + 200, { steps: 8 });
    await page.mouse.up();
    await page.waitForTimeout(400);
  };
  await drag(-640);
  const turned = await state();
  is(!turned.hidden && turned.turn === 90, 'dragging half the width of the picture turned it to ' + turned.turn);
  await page.locator('.turn input').focus();
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(300);
  const stepped = await state();
  is(stepped.turn === 100 && stepped.sum !== turned.sum, 'the arrow keys do not turn it');
  let last = stepped.sum;
  const settled = {};
  for (const season of ['autumn', 'winter', 'spring', 'summer']) {
    await page.locator(`.turner input[value=${season}]`).check({ force: true });
    await page.waitForTimeout(1500);
    const now = await state();
    is(now.season === season && now.sum !== last, season + ' does not show');
    last = settled[season] = now.sum;
  }
  for (const season of ['winter', 'autumn', 'spring', 'winter']) {
    await page.locator(`.turner input[value=${season}]`).check({ force: true });
    await page.waitForTimeout(120);
  }
  await page.waitForTimeout(1500);
  is((await state()).sum === settled.winter, 'changing season quickly leaves the wrong picture');
  is(await page.locator('.turner input[value=winter] + span').evaluate(e => getComputedStyle(e).backgroundColor) === 'rgb(245, 200, 115)', 'the chosen season is not lit under the pointer');
  await drag(-72);
  is((await state()).turn === 110, 'it does not turn after a change of season');
  // The house builds itself once as you reach it, then follows the slider.
  const house = () => page.evaluate(() => [document.querySelectorAll('.rise picture.shown').length, document.querySelector('.summer time').textContent, document.querySelector('.clock span').textContent]);
  await page.locator('#summer').scrollIntoViewIfNeeded();
  await page.evaluate(() => document.querySelector('.rise').scrollIntoView({ block: 'center', behavior: 'instant' }));
  await page.waitForFunction(() => document.querySelectorAll('.rise picture.shown').length < 4, null, { timeout: 6000 }).catch(() => fail('handling', 'the house does not build itself'));
  await page.waitForFunction(() => document.querySelectorAll('.rise picture.shown').length === 7, null, { timeout: 9000 }).catch(() => fail('handling', 'the house is not finished'));
  await page.locator('.clock input').fill('2');
  is((await house()).slice(0, 2).join() === '3,12:11', 'the slider shows ' + await house());
  await page.locator('.clock input').press('End');
  is((await house())[0] === 7, 'the End key does not finish the house');
  // The language menu.
  await page.evaluate(() => scrollTo(0, 0));
  await page.locator('.languages summary').click();
  await page.keyboard.press('Escape');
  is(!await page.locator('.languages').evaluate(e => e.open), 'Escape does not close the language menu');
  await page.evaluate(() => { location.hash = 'winter'; });
  await page.locator('.languages summary').click();
  await page.locator('.language-options a[lang=ja]').click();
  await page.waitForURL(url + 'ja/#winter', { timeout: 5000 }).catch(() => fail('handling', 'changing language loses the place: ' + page.url()));
  await page.context().close();
}

async function checkTouch() {
  const page = await open('touch', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await page.goto(url + '?lang=en');
  await page.waitForTimeout(1200);
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const swipe = async (dx, dy) => {
    await touch('touchStart', 250, 350);
    for (let i = 1; i <= 8; i++) { await touch('touchMove', 250 + dx * i / 8, 350 + dy * i / 8); await page.waitForTimeout(16); }
    await touch('touchEnd');
    await page.waitForTimeout(300);
    return page.evaluate(() => [+document.querySelector('.turner').elements.turn.value, scrollY]);
  };
  const [turn, still] = await swipe(-190, 0);
  if (turn < 60 || still) fail('touch', `a sideways swipe turned it to ${turn} and scrolled ${still}`);
  const [, scrolled] = await swipe(0, -200);
  if (scrolled < 50) fail('touch', 'an upward swipe over the picture does not scroll the page');
  await page.context().close();
}

async function checkQuiet() {
  const still = await open('reduced motion', { reducedMotion: 'reduce' });
  await still.goto(url + '?lang=en');
  await still.evaluate(() => document.querySelector('.rise').scrollIntoView({ block: 'center' }));
  await still.waitForTimeout(1500);
  if (await still.locator('.rise picture.shown').count() !== 7) fail('reduced motion', 'the house builds itself');
  await still.context().close();
  const plain = await open('no scripting', { javaScriptEnabled: false });
  await plain.goto(url);
  for (const selector of ['.turner', '.clock']) if (await plain.locator(selector).isVisible()) fail('no scripting', selector + ' shows but cannot work');
  if (!await plain.locator('.stage img').isVisible()) fail('no scripting', 'no village');
  await plain.locator('.languages summary').click();
  await plain.locator('.language-options a[lang=de]').click();
  if (plain.url() !== url + 'de/') fail('no scripting', 'the language menu went to ' + plain.url());
  await plain.context().close();
}

async function checkLost() {
  const page = await open('404');
  const response = await page.goto(url + 'ja/no/such/page/');
  if (response.status() !== 404) fail('404', 'status ' + response.status());
  const found = await page.evaluate(() => ({ styled: getComputedStyle(document.querySelector('.site-header')).backgroundColor, links: Array.from(document.links, a => a.href), wide: document.documentElement.scrollWidth > innerWidth, icon: document.querySelector('.brand img').naturalWidth }));
  if (found.styled !== 'rgb(20, 40, 40)' || !found.icon || found.wide) fail('404', 'not styled');
  links.push(...found.links.map(href => ['404', href]));
  await page.context().close();
}

const work = [checkHandling, checkTouch, checkQuiet, checkLost, ...LANGS.flatMap(lang => PAGES.map(path => () => checkPage(lang, path))), ...LOCALES.map(locale => () => checkLocale(locale))];
const total = work.length;
try {
  await Promise.all(Array.from({ length: 6 }, async () => { for (let job; (job = work.shift());) await job(); }));
} catch (error) {
  fail('stopped', error.message);
} finally {
  await browser.close();
  server.close();
}
// Every language has the same sections, so changing language keeps the reader's place.
for (const path of PAGES) for (const [lang] of LANGS) {
  const [mine, theirs] = [lang, 'en'].map(code => (ids[`${code} ${path || 'home'}`] ?? []).join());
  if (mine !== theirs) fail(`${lang} ${path || 'home'}`, 'its ids differ from English');
}
const outside = new Set();
for (const [where, href] of links) {
  const to = new URL(href);
  if (to.origin !== origin) { outside.add(href); continue; }
  const there = anchors[to.pathname];
  if (!there) fail(where, 'a link to nowhere: ' + to.pathname);
  else if (to.hash && !there.includes(to.hash.slice(1))) fail(where, 'a link to a missing part: ' + to.pathname + to.hash);
}
console.log(`${total} checks, ${links.length} links. Links to other sites, not opened:\n  ${[...outside].sort().join('\n  ')}`);
if (problems.length) { console.error(`\n${problems.length} problems\n  ` + [...new Set(problems)].join('\n  ')); process.exitCode = 1; } else console.log('No problems.');
