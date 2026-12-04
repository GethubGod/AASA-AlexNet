import { mulberry32, fmt } from './util.js';
import { MAX_MULTIPLIER } from './config.js';

// ev: event name reported by the game. mode 'add' accumulates, 'set' keeps the best value.
// run: progress resets at the start of each run.
const TEMPLATES = [
  { id: 'coins_run', ev: 'coin', mode: 'add', run: true, base: 120, step: 45, round: 10, text: (n) => `Collect ${fmt(n)} coins in one run` },
  { id: 'coins_total', ev: 'coin', mode: 'add', run: false, base: 400, step: 200, round: 50, text: (n) => `Collect ${fmt(n)} coins` },
  { id: 'jumps', ev: 'jump', mode: 'add', run: false, base: 20, step: 8, round: 1, text: (n) => `Jump ${n} times` },
  { id: 'rolls', ev: 'roll', mode: 'add', run: false, base: 15, step: 6, round: 1, text: (n) => `Roll ${n} times` },
  { id: 'score_run', ev: 'score', mode: 'set', run: true, base: 3000, step: 2000, round: 500, text: (n) => `Score ${fmt(n)} points in one run` },
  { id: 'dist_run', ev: 'dist', mode: 'set', run: true, base: 500, step: 220, round: 50, text: (n) => `Run ${fmt(n)} m in one run` },
  { id: 'clean_run', ev: 'clean', mode: 'set', run: true, base: 400, step: 180, round: 50, text: (n) => `Run ${fmt(n)} m without stumbling` },
  { id: 'powerups', ev: 'powerup', mode: 'add', run: false, base: 3, step: 1.5, round: 1, text: (n) => `Pick up ${n} power-ups` },
  { id: 'roof', ev: 'roof', mode: 'add', run: false, base: 80, step: 50, round: 10, text: (n) => `Run ${n} m on van roofs` },
  { id: 'scooter', ev: 'scooter', mode: 'add', run: false, base: 1, step: 0.4, round: 1, text: (n) => (n === 1 ? 'Ride a scooter' : `Ride a scooter ${n} times`) },
  { id: 'lanes', ev: 'lane', mode: 'add', run: false, base: 50, step: 25, round: 5, text: (n) => `Change lanes ${n} times` },
  { id: 'boxes', ev: 'box', mode: 'add', run: false, base: 1, step: 0.5, round: 1, text: (n) => (n === 1 ? 'Open a mystery box' : `Open ${n} mystery boxes`) },
  { id: 'magnets_run', ev: 'magnet', mode: 'add', run: true, base: 1, step: 0.34, round: 1, text: (n) => (n === 1 ? 'Pick up a magnet' : `Pick up ${n} magnets in one run`) },
  { id: 'lantern_total', ev: 'lantern', mode: 'add', run: false, base: 1, step: 0.5, round: 1, text: (n) => (n === 1 ? 'Fly with a sky lantern' : `Fly with ${n} sky lanterns`) },
];

export class Missions {
  constructor(save, callbacks) {
    this.save = save;
    this.cb = callbacks;
    this.refresh();
  }

  static setFor(level) {
    const r = mulberry32(level * 9973 + 17);
    const idx = TEMPLATES.map((_, i) => i);
    for (let i = idx.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [idx[i], idx[j]] = [idx[j], idx[i]];
    }
    return idx.slice(0, 3).map((i) => {
      const t = TEMPLATES[i];
      const target = Math.max(1, Math.round((t.base + t.step * level) / t.round) * t.round);
      return { ...t, target, label: t.text(target) };
    });
  }

  refresh() {
    this.list = Missions.setFor(this.save.missionLevel);
  }

  progress(i) {
    return Math.min(this.list[i].target, Math.floor(this.save.missionProgress[i]));
  }

  startRun() {
    this.list.forEach((m, i) => {
      if (m.run && !this.save.missionDone[i]) this.save.missionProgress[i] = 0;
    });
  }

  report(ev, v) {
    let completed = false;
    const p = this.save.missionProgress;
    this.list.forEach((m, i) => {
      if (m.ev !== ev || this.save.missionDone[i]) return;
      if (m.mode === 'add') p[i] += v;
      else if (v > p[i]) p[i] = v;
      else return;
      if (p[i] >= m.target) {
        p[i] = m.target;
        this.save.missionDone[i] = true;
        completed = true;
        this.cb.onComplete(m);
      }
    });
    if (completed && this.save.missionDone.every(Boolean)) this.levelUp();
    return completed;
  }

  levelUp() {
    if (this.save.missionLevel < MAX_MULTIPLIER - 1) this.save.missionLevel++;
    this.save.missionProgress = [0, 0, 0];
    this.save.missionDone = [false, false, false];
    this.refresh();
    this.cb.onLevelUp(this.save.missionLevel + 1);
  }
}
