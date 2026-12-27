/**
 * Plays the colonies the site's pictures show and saves them to .work/saves. Each is a seeded colony run by the
 * game's own harness steward, with a pasture painted on day 16 and stocked as if from a caravan.
 *
 *   cd ../sims_3d && node --import tsx ../hearthbound-farm-site/tools/colonies.mts [name ...]
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { startRaid } from '../../sims_3d/assets/scripts/sim/Combat.ts';
import { addAnimals, pastures } from '../../sims_3d/assets/scripts/sim/Livestock.ts';
import { findFarmSite } from '../../sims_3d/assets/scripts/sim/Proposals.ts';
import { deserializeWorld, serializeWorld } from '../../sims_3d/assets/scripts/sim/Save.ts';
import { TICKS_PER_HOUR } from '../../sims_3d/assets/scripts/sim/SimClock.ts';
import { World } from '../../sims_3d/assets/scripts/sim/World.ts';
import { ZoneKind } from '../../sims_3d/assets/scripts/sim/Zones.ts';
import { PLAYERS } from '../../sims_3d/tools/harness/players.ts';
import { loadContentFromDisk } from '../../sims_3d/tools/lib/content.ts';

const out = fileURLToPath(new URL('../.work/saves/', import.meta.url));
mkdirSync(out, { recursive: true });
const content: any = loadContentFromDisk();
const save = (name: string, w: any): void => {
  writeFileSync(`${out}${name}.json`, serializeWorld(w));
  console.log(name, `day ${w.clock.day}, ${w.clock.hour}:${String(w.clock.minuteOfDay % 60).padStart(2, '0')}, ${w.season}, ${w.settlers.filter((s: any) => s.alive).length} settlers, ${w.structures.rooms.length} rooms`);
};

/** Finds a clear patch, fences it and puts a hen coop well inside the gate. */
function paintPasture(w: any): boolean {
  const patch = findFarmSite(w, 9, 7);
  if (!patch) return false;
  w.paintZone(patch, ZoneKind.Pasture);
  const p: any = pastures(w)[0], cols = w.map.width;
  const spot = p?.inside.find((i: number) => i !== p.trough && !w.structures.at(i)
    && Math.abs(i % cols - p.gate % cols) + Math.abs(Math.floor(i / cols) - Math.floor(p.gate / cols)) > 2);
  if (spot !== undefined) w.placeDefence('henCoop', { x: spot % cols, y: Math.floor(spot / cols), w: 1, h: 1 });
  return true;
}

function town(prefix: string, seed: number, days: number[], biome?: string): void {
  const player = PLAYERS.steward(seed);
  const w: any = new World(seed, content, player.mode, 'drawn', biome);
  let painted = false, stocked = false;
  for (const day of days) {
    while (w.clock.day < day || w.clock.hour < 10) {
      for (let t = 0; t < TICKS_PER_HOUR; t++) w.tick();
      player.act(w);
      if (!painted && w.clock.day >= 16) painted = paintPasture(w);
      if (painted && !stocked && w.clock.day >= 18 && pastures(w)[0]?.fenced) {
        stocked = true;
        for (const [animal, count] of [['sheep', 4], ['hen', 5], ['keptGoat', 2]] as const) addAnimals(w, animal, count, pastures(w)[0]);
      }
    }
    save(`${prefix}-d${day}`, w);
  }
}

/** The first bedroom of a new colony, at seven points between the stakes and the front door. */
function rise(): void {
  const player = PLAYERS.steward(3);
  const w: any = new World(3, content, player.mode, 'drawn');
  const marks = [0.02, 0.12, 0.3, 0.5, 0.72, 0.86, 1];
  for (let t = 0, k = 0; k < marks.length; t++) {
    w.tick();
    if (t % TICKS_PER_HOUR === 0) player.act(w);
    const room = w.structures.rooms[0];
    if (!room) continue;
    let all = 0, built = 0;
    for (const s of w.structures.pieces(room)) {
      const work = Math.max(1, s.def.work);
      all += work;
      if (s.built) built += work;
    }
    if (room.complete || (marks[k] < 1 && built / all >= marks[k])) save(`rise-${k++}`, w);
  }
}

/** Raiders let into the seed 9 town, saved as they reach the first settlers. */
function fight(): void {
  const w: any = deserializeWorld(readFileSync(`${out}town9-d76.json`, 'utf8'), content);
  startRaid(w, content.enemies.raider, 5, 'fight');
  for (let t = 0; t < 14400 && w.raid; t++) {
    w.tick();
    const close = w.raid?.enemies.filter((e: any) => w.settlers.some((s: any) => s.alive && Math.hypot(s.x - e.x, s.y - e.y) < 1.6));
    if (close?.length >= 2) return save('fight', w);
  }
  throw new Error('The raiders never reached anyone');
}

const JOBS: Record<string, () => void> = {
  town3: () => town('town3', 3, [68, 92, 110]),
  town9: () => { town('town9', 9, [76, 124]); fight(); },
  highlands: () => town('highlands', 9, [45], 'pine_highlands'),
  flats: () => town('flats', 9, [45], 'saltreach_flats'),
  fen: () => town('fen', 9, [45], 'mirefen'),
  rise,
};
const wanted = process.argv.slice(2);
for (const name of wanted.length ? wanted : Object.keys(JOBS)) JOBS[name]();
