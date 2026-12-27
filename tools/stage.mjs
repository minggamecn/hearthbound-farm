// Opens the 3D game's web build with a saved colony in it and gives control of the camera, the clock and the season.
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

export const GAME = resolve(process.env.HB_GAME ?? join(import.meta.dirname, '../../sims_3d'));
export const BUILD = resolve(process.env.HB_BUILD ?? join(GAME, 'build/web-mobile'));
export const { chromium } = await import(pathToFileURL(join(GAME, 'node_modules/playwright-core/index.mjs')));

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.wasm': 'application/wasm' };

export async function serveBuild() {
  const server = createServer((req, res) => {
    let file = resolve(BUILD, '.' + decodeURIComponent(new URL(req.url, 'http://x').pathname));
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
    if (!(file + sep).startsWith(BUILD + sep) || !existsSync(file)) return void res.writeHead(404).end();
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream' });
    createReadStream(file).pipe(res);
  });
  await new Promise(done => server.listen(0, '127.0.0.1', done));
  return { server, url: `http://127.0.0.1:${server.address().port}/index.html` };
}

export const launch = () => chromium.launch({
  executablePath: process.env.HB_BROWSER ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu-rasterization']
});

/** A page with the save loaded, paused, in 3D, at `width` x `height` CSS pixels and twice that in the picture. */
export async function openColony(browser, url, { save, width = 960, height = 480, scale = 2, lang = 'en', freeze = false }) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale, isMobile: true, hasTouch: true, locale: 'en-US' });
  page.on('pageerror', e => { throw e; });
  await page.addInitScript(text => {
    localStorage.clear();
    localStorage.setItem('hearthbound.save.1', text);
    localStorage.setItem('hearthbound.settings', JSON.stringify({ tips: false, advice: false, batterySaver: false, reducedMotion: true }));
    localStorage.setItem('hearthbound.guide.1', JSON.stringify({ seen: [], welcomed: true }));
  }, readFileSync(save, 'utf8'));
  await page.goto(`${url}?lang=${lang}`);
  // The clock runs until the art is in; a fight would be over by then.
  if (freeze) await page.waitForFunction(() => globalThis.hearthbound?.world && (hearthbound.world.tick = () => {}), null, { timeout: 90000 });
  await page.waitForFunction(() => globalThis.hearthbound?.artReady && globalThis.hearthbound.root.worldView.village?.chunks.size > 0, null, { timeout: 90000 });
  await page.evaluate(() => {
    const g = globalThis.hearthbound, r = g.root;
    r.setSpeed(0);
    for (let i = 0; i < 40 && r.cards.isOpen; i++) r.cards.showNext();
    const events = g.world.events;
    for (let i = events.length - 1; i >= 0; i--) if (events[i].text?.k === 'root.welcomeBack') events.splice(i, 1);
    globalThis.stage = {
      /** The middle of the finished rooms, in tiles. */
      middle() {
        const rooms = g.world.structures.rooms;
        const xs = rooms.map(q => q.x + q.def.width / 2).sort((a, b) => a - b), ys = rooms.map(q => q.y + q.def.height / 2).sort((a, b) => a - b);
        return [(xs[0] + xs.at(-1)) / 2, (ys[0] + ys.at(-1)) / 2];
      },
      look({ x = 0, y = 0, at, zoom = 1.4, yaw = .21, pitch = .6, hour, season, hud = false, shift = [0, 0] }) {
        const v = r.worldView.village;
        if (hour !== undefined) { v.sky.running = false; v.sky.hour = hour; }
        if (season) r.addressSeason = season;
        r.setScenery(!hud);
        r.worldView.root.getChildByName('Labels').active = hud;
        r.setZoom(zoom);
        v.projection = v.projection.orbit(yaw - v.projection.yaw).tilt(pitch - v.projection.pitch);
        const [cx, cy] = at ?? this.middle();
        // `shift` moves the middle by a share of the picture, whichever way the camera faces.
        const tile = r.worldView.pixelWidth / g.world.map.width, high = 720 / (tile * zoom), wide = high * innerWidth / innerHeight;
        const [ox, oy] = v.projection.unproject(shift[0] * wide, shift[1] * high);
        r.camX = (cx + x - ox) * tile;
        r.camY = (cy + y - oy) * tile;
        r.applyCamera();
      }
    };
  });
  return page;
}
