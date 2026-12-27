// Takes every picture on the site from the 3D game itself, into .work/shots as PNG. tools/images.py makes the web files.
//
//   node tools/shoot.mjs                 # everything
//   node tools/shoot.mjs hero rise       # only these groups
//   node tools/shoot.mjs fight ideas     # only the pictures taken in these saves
//   HB_LANGS=fr,ja node tools/shoot.mjs ui/town3-d110   # a group's pictures from one save, in some languages
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { GAME, launch, openColony, serveBuild } from './stage.mjs';

const WORK = join(import.meta.dirname, '../.work');
const OUT = join(WORK, 'shots');
const SAVES = join(WORK, 'saves');
const STORE = join(GAME, 'build/store/saves');
mkdirSync(OUT, { recursive: true });

export const TURNS = 36;
const SEASONS = {
  summer: { season: { season: 'summer', frac: .4 }, hour: 9 },
  autumn: { season: { season: 'autumn', frac: .8 }, hour: 16.4 },
  winter: { season: { season: 'winter', frac: .7 }, hour: 10 },
  spring: { season: { season: 'spring', frac: .35 }, hour: 7.4 }
};
const LANGS = ['en', 'de', 'fr', 'es', 'pt-BR', 'ja', 'ko', 'zh-Hans', 'zh-Hant'];

const jobs = [];
/** One page: a save at a size, and what to photograph in it. */
const page = (group, save, [width, height], fn, options = {}) => jobs.push({ group, save, width, height, fn, options });

for (const [name, look] of Object.entries(SEASONS)) {
  page('hero', 'town3-d68', [1280, 720], async (p, shot) => {
    for (let i = 0; i < TURNS; i++) {
      await shot(`hero-${name}-${String(i).padStart(2, '0')}`, { zoom: 1.5, pitch: .46, yaw: -.6 + i * 2 * Math.PI / TURNS, shift: [0, .1], ...look }, i ? 260 : 3500);
    }
  }, { scale: 1.5 });
}

for (let i = 0; i < 7; i++) {
  page('rise', `rise-${i}`, [1280, 720], (p, shot) => shot(`rise-${i}`, { at: [114.5, 103], zoom: 3.3, pitch: .42, yaw: -.45, shift: [.2, -.03] }, 1500), { scale: 1.5 });
}

page('wide', 'town3-d68', [1280, 640], async (p, shot) => {
  await shot('flock', { at: [104, 106.5], zoom: 3.5, pitch: .42, yaw: -.5, shift: [.12, .02], ...SEASONS.autumn, season: { season: 'autumn', frac: .55 } }, 3000);
});
// The raid itself, with both sides stepped out from behind the wagon onto the grass.
page('wide', 'fight', [1280, 640], async (p, shot) => {
  const yaw = -.3, at = [121.7, 93.6];
  await p.evaluate(([yaw, [cx, cy]]) => {
    const w = hearthbound.world, v = hearthbound.root.worldView.village;
    const place = (o, across, back) => { o.x = cx + Math.cos(yaw) * across - Math.sin(yaw) * back; o.y = cy + Math.sin(yaw) * across + Math.cos(yaw) * back; };
    const fighters = w.settlers.filter(s => s.alive && s.activity?.plan.kind === 'fight'), band = w.raid.enemies.filter(e => e.state === 'fight');
    band.forEach((e, i) => place(e, [.55, 1.0, .7, 1.75][i], [1.5, .3, -.9, .9][i]));
    fighters.forEach((s, i) => {
      place(s, [-.5, -1.9, -.55, -1.6, -.35, -2.3, -2.9][i], [1.7, 1.2, .3, -.1, -1.1, -1.2, .4][i]);
      const foe = band[[0, 0, 1, 1, 2, 2, 3][i]] ?? band[0];
      Object.assign(v.people.get(s).pose, { heading: Math.atan2(foe.x - s.x, s.y - foe.y) * 180 / Math.PI, lastTick: w.clock.totalTicks, stride: 0 });
    });
    band.forEach((e, i) => { e.target = fighters[[0, 2, 4, 2][i]].id; e.cooldown = w.clock.totalTicks + 1000; });
  }, [yaw, at]);
  await shot('fight', { at, zoom: 4.3, pitch: .5, yaw, shift: [.03, -.02], hour: 20.2 }, 1500);
}, { freeze: true });
page('wide', 'town3-d92', [1280, 640], async (p, shot) => {
  await shot('winter', { zoom: 1.35, pitch: .42, yaw: -.4, hour: 9.5, season: { season: 'winter', frac: .75 }, shift: [0, .02] }, 3000);
});

page('wide', 'town3-d110', [1280, 640], async (p, shot) => {
  const at = await p.evaluate(() => { const s = hearthbound.world.settlers.find(s => s.name === 'Tavi'); return [s.x, s.y]; });
  await shot('mist', { at, zoom: 4.4, pitch: .4, yaw: -.5, hour: 7.6, season: { season: 'spring', frac: .5 }, shift: [.16, 0] }, 3000);
});

for (const [save, name, who] of [['town3-d110', 'library', 'Ravi'], ['town9-d124', 'stone', 'Aldric'], ['town9-d124', 'bridge', 'Ruth']]) {
  page('people', save, [720, 540], async (p, shot) => {
    const s = await p.evaluate(who => {
      const s = hearthbound.world.settlers.find(s => s.name === who);
      return { at: [s.x, s.y + .3], yaw: hearthbound.root.worldView.village.people.get(s).node.eulerAngles.y * Math.PI / 180 + .35 };
    }, who);
    await shot(name, { ...s, zoom: 7, pitch: .36, hour: 9 }, 1200);
  });
}

page('people', 'town9-d124', [720, 540], async (p, shot) => {
  const at = await p.evaluate(() => { const s = hearthbound.world.settlers.find(s => s.name === 'Ana'); return [s.x + .4, s.y - .5]; });
  await shot('meal', { at, yaw: -.4, zoom: 7.4, pitch: .36, hour: 9 }, 1200);
}, { freeze: true });

// Everyone at home, called out onto the grass south of the palisade for a photograph.
page('people', 'town3-d110', [1280, 560], async (p, shot) => {
  const look = { yaw: .2, zoom: 6.4, pitch: .27, hour: 8.6, season: { season: 'summer', frac: .4 } };
  const at = await p.evaluate(yaw => {
    const w = hearthbound.world, v = hearthbound.root.worldView.village, [mx, my] = stage.middle();
    const across = [Math.cos(yaw), Math.sin(yaw)], back = [-Math.sin(yaw), Math.cos(yaw)], c = [mx + 1, my - 29];
    const here = w.settlers.filter(s => s.alive && s.away < 0);
    here.forEach((s, i) => {
      const k = i - (here.length - 1) / 2, row = i % 2 * .95;
      s.x = c[0] + across[0] * k * .66 + back[0] * row;
      s.y = c[1] + across[1] * k * .66 + back[1] * row;
      s.activity = s.carrying = null;
      Object.assign(v.people.get(s).pose, { heading: yaw * 180 / Math.PI - Math.sign(k) * 8, lastTick: w.clock.totalTicks, stride: 0 });
    });
    return c;
  }, look.yaw);
  await shot('everyone', { ...look, at, shift: [0, -.14] }, 2500);
});

for (const [save, name, season] of [['highlands-d45', 'highlands', 'winter'], ['flats-d45', 'flats', 'summer'], ['fen-d45', 'fen', 'summer'], ['town9-d76', 'vale', 'summer']]) {
  page('valleys', save, [960, 480], (p, shot) => shot(`valley-${name}`, { zoom: 1.35, pitch: .45, yaw: -.5, hour: 10, season: { season, frac: .5 } }, 3000));
}

// The game with its controls, in each language.
for (const lang of (process.env.HB_LANGS?.split(',') ?? LANGS)) {
  const ui = (save, name, setup, wait = 1800) => page('ui', save, [960, 540], async p => {
    await p.evaluate(setup);
    await p.waitForTimeout(wait);
    await p.screenshot({ path: join(OUT, `${name}-${lang}.png`) });
  }, { lang });
  const frame = `const w = hearthbound.world, rooms = w.structures.rooms, xs = rooms.flatMap(r => [r.x, r.x + r.def.width - 1]), ys = rooms.flatMap(r => [r.y, r.y + r.def.height - 1]), x = Math.min(...xs) - 2, y = Math.min(...ys) - 2; hearthbound.root.focusRect(x, y, Math.max(...xs) - x + 3, Math.max(...ys) - y + 3);`;
  ui('settler', 'ui-settler', `(() => { const { world, root } = hearthbound; root.setSpeed(1); root.select(world.settlers.find(s => s.name === 'Ravi')); })()`, 2200);
  ui('ideas', 'ui-ideas', `(() => { ${frame} w.tick = () => {}; hearthbound.root.setSpeed(1); setTimeout(() => hearthbound.root.showIdea(0), 900); })()`, 2600);
  ui('town3-d110', 'ui-region', `(() => { const { world, root } = hearthbound; world.tick = () => {}; ${frame} root.setSpeed(1); root.openRegion(); root.sheet.setLevel(2); const i = world.region.sites.findIndex(s => s.kind === 'ruin' && s.usesLeft > 0 && !s.explored); if (i >= 0) root.pickSite(i); root.zoomRegion(1); })()`, 2600);
}

const wanted = process.argv.slice(2);
const queue = jobs.filter(job => !wanted.length || wanted.includes(job.group) || wanted.includes(job.save) || wanted.includes(`${job.group}/${job.save}`));
const { server, url } = await serveBuild();
const browser = await launch();
try {
  await Promise.all(Array.from({ length: 5 }, async () => {
    for (let job; (job = queue.shift());) {
      const save = [SAVES, STORE].map(dir => join(dir, job.save + '.json')).find(existsSync);
      if (!save) throw new Error(`No save for ${job.save}: run tools/colonies.mts first`);
      const p = await openColony(browser, url, { save, width: job.width, height: job.height, ...job.options });
      await job.fn(p, async (name, look, wait) => {
        await p.evaluate(look => stage.look(look), look);
        await p.waitForTimeout(wait);
        await p.screenshot({ path: join(OUT, name + '.png') });
      });
      await p.close();
      console.log(job.group, job.save, job.options.lang ?? '');
    }
  }));
} finally {
  await browser.close();
  server.close();
}
