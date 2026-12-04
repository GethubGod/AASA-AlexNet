import {
  LANE_X, VAN, RAMP_L, SPAWN_AHEAD, FLY_HEIGHT, STEP_UP, speedAt,
} from './config.js';
import {
  vanModel, rampModel, lowBarrierModel, highBarrierModel, cartModel, coinModel, buildPickup,
  VAN_STYLE_COUNT, BANNER_COUNT,
} from './models.js';
import { clamp, lerp, rand, randInt, pick, shuffle, weighted } from './util.js';

// Track coordinates: s is distance along the track (forward). World z = -s.
export class World {
  constructor(scene, hooks) {
    this.scene = scene;
    this.hooks = hooks;
    this.obstacles = [];
    this.coins = [];
    this.pickups = [];
    this.clearZones = [];
    this.reset();
  }

  reset() {
    for (const o of this.obstacles) this.scene.remove(o.mesh);
    for (const c of this.coins) this.scene.remove(c.mesh);
    for (const p of this.pickups) this.scene.remove(p.mesh);
    this.obstacles = [];
    this.coins = [];
    this.pickups = [];
    this.clearZones = [];
    this.nextRowS = 64;
    this.prevRowS = 10;
    this.blocked = [0, 0, 0];
    this.movingUntil = [0, 0, 0];
    this.lastPowerS = 0;
    this.nextPowerGap = rand(160, 260);
    this.lastCharmS = 0;
    this.nextCharmGap = rand(900, 1400);
    this.lastLetterS = 0;
    this.nextLetterGap = rand(250, 450);
    for (let s = 14; s < 56; s += 2.3) this.addCoin(LANE_X[1], 0.9, s);
  }

  // ---------- spawning helpers ----------

  addObstacle(o, mesh) {
    o.ps0 = o.s0;
    o.ps1 = o.s1;
    o.mesh = mesh;
    mesh.position.set(o.x, 0, -(o.s0 + o.s1) / 2);
    this.scene.add(mesh);
    this.obstacles.push(o);
    return o;
  }

  addVan(lane, s0, oncoming, reach) {
    const mesh = vanModel(randInt(0, VAN_STYLE_COUNT - 1), oncoming);
    return this.addObstacle({
      kind: 'van', lane, x: LANE_X[lane], s0, s1: s0 + VAN.L, hw: VAN.W / 2, yb: 0, yt: VAN.H,
      solid: true, top: true, moving: oncoming, active: false, v: 0, reach,
    }, mesh);
  }

  addRamp(lane, s1) {
    return this.addObstacle({
      kind: 'ramp', lane, x: LANE_X[lane], s0: s1 - RAMP_L, s1, hw: 1.0, yb: 0, yt: VAN.H, h: VAN.H,
      solid: false, ramp: true,
    }, rampModel());
  }

  addBarrier(lane, s, type) {
    const x = LANE_X[lane];
    if (type === 'low') {
      return this.addObstacle({ kind: 'low', lane, x, s0: s - 0.15, s1: s + 0.15, hw: 1.05, yb: 0, yt: 1.0, solid: true }, lowBarrierModel());
    }
    if (type === 'high') {
      return this.addObstacle({ kind: 'high', lane, x, s0: s - 0.12, s1: s + 0.12, hw: 1.2, yb: 1.3, yt: 3.4, solid: true }, highBarrierModel(randInt(0, BANNER_COUNT - 1)));
    }
    return this.addObstacle({ kind: 'cart', lane, x, s0: s - 1.1, s1: s + 1.1, hw: 0.95, yb: 0, yt: 1.2, solid: true, top: true }, cartModel());
  }

  addCoin(x, y, s) {
    const mesh = coinModel();
    mesh.position.set(x, y, -s);
    this.scene.add(mesh);
    this.coins.push({ x, y, s, mesh, mag: false });
  }

  addPickup(type, lane, s, y, letter = '') {
    const { root, inner } = buildPickup(type, letter);
    const x = LANE_X[lane];
    root.position.set(x, y, -s);
    this.scene.add(root);
    this.pickups.push({ type, letter, x, y, s, mesh: root, inner });
  }

  removeObstacle(i) {
    this.scene.remove(this.obstacles[i].mesh);
    this.obstacles.splice(i, 1);
  }

  // Removes obstacles overlapping [a, b]. lane null means every lane.
  // Oncoming vans are removed if they would drive into the range.
  removeObstacles(lane, a, b) {
    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const o = this.obstacles[i];
      if (lane !== null && o.lane !== lane) continue;
      const hit = o.moving ? o.s1 > a && o.s0 < b + 110 : o.s1 > a && o.s0 < b;
      if (hit) this.removeObstacle(i);
    }
  }

  addClearZone(a, b) {
    this.clearZones.push([a, b]);
  }

  inClear(a, b) {
    return this.clearZones.some(([z0, z1]) => b > z0 && a < z1);
  }

  spawnSkyCoins(a, b) {
    let lane = randInt(0, 2);
    let until = a + rand(16, 26);
    for (let s = a; s < b; s += 2.2) {
      if (s > until) {
        lane = clamp(lane + pick([-1, 1]), 0, 2);
        until = s + rand(16, 26);
      }
      this.addCoin(LANE_X[lane], FLY_HEIGHT + 0.9, s);
    }
  }

  // ---------- queries ----------

  // Highest walkable surface under the runner that is not above y + STEP_UP.
  groundAt(x, s, y) {
    let g = 0;
    for (const o of this.obstacles) {
      if (!o.top && !o.ramp) continue;
      if (Math.abs(x - o.x) > o.hw + 0.1) continue;
      let h;
      if (o.ramp) {
        if (s < o.s0 || s > o.s1) continue;
        h = ((s - o.s0) / (o.s1 - o.s0)) * o.h;
      } else {
        if (s + 0.3 < o.s0 || s - 0.3 > o.s1) continue;
        h = o.yt;
      }
      if (h <= y + STEP_UP && h > g) g = h;
    }
    return g;
  }

  // Height for a coin in a lane, or null where a coin would sit inside something.
  coinHeight(lane, s) {
    let y = 0.9;
    for (const o of this.obstacles) {
      if (o.lane !== lane) continue;
      if (o.moving) {
        if (s > o.s0 - 50 && s < o.s1 + 2) return null;
        continue;
      }
      if (o.kind === 'ramp') {
        if (s >= o.s0 && s <= o.s1) y = Math.max(y, ((s - o.s0) / (o.s1 - o.s0)) * o.h + 0.9);
      } else if (o.kind === 'van') {
        if (s > o.s0 - 0.6 && s < o.s1 + 0.6) {
          if (!o.reach) return null;
          y = Math.max(y, o.yt + 0.9);
        }
      } else if (o.kind === 'cart' || o.kind === 'low') {
        const mid = (o.s0 + o.s1) / 2;
        const dd = Math.abs(s - mid);
        const span = 3.8;
        const lift = o.kind === 'cart' ? 1.4 : 1.25;
        if (dd < span) y = Math.max(y, 0.9 + lift * Math.cos(((dd / span) * Math.PI) / 2));
      }
    }
    return y;
  }

  // ---------- generation ----------

  generateRow() {
    const R = this.nextRowS;
    const d = clamp((R - 100) / 5000, 0, 1);
    const spd = speedAt(R);
    const spacing = Math.max(18, spd * lerp(1.7, 0.95, d));
    const placed = [null, null, null];
    let rampLane = -1;
    const free = [0, 1, 2].filter((l) => this.blocked[l] <= R - 0.5);
    const vanLanes = () => [0, 1, 2].filter((l) => this.blocked[l] > R).length;
    const barrierType = () => weighted([['low', 4], ['high', 3.2], ['cart', 2]]);

    if (!this.inClear(R - 10, R + 14)) {
      const pattern = weighted([
        ['single', 3 - 2 * d],
        ['double', 1.5 + d],
        ['triple', d > 0.25 ? 1.6 * d : 0],
        ['vans', 2 + d],
        ['moving', d > 0.06 ? 0.8 + 1.2 * d : 0],
        ['empty', 0.7],
      ]);
      switch (pattern) {
        case 'single': {
          if (!free.length) break;
          const l = pick(free);
          this.addBarrier(l, R, barrierType());
          placed[l] = 'b';
          break;
        }
        case 'double': {
          for (const l of shuffle(free).slice(0, 2)) {
            this.addBarrier(l, R, barrierType());
            placed[l] = 'b';
          }
          break;
        }
        case 'triple': {
          for (const l of free) {
            this.addBarrier(l, R, barrierType());
            placed[l] = 'b';
          }
          break;
        }
        case 'vans': {
          const want = Math.random() < 0.3 + 0.4 * d ? 2 : 1;
          let added = 0;
          for (const l of shuffle(free)) {
            if (added >= want || vanLanes() >= 2) break;
            const chain = 1 + randInt(0, Math.round(1 + 2 * d));
            const ramp = this.blocked[l] <= R - RAMP_L - 1 && Math.random() < 0.5;
            if (ramp) {
              this.addRamp(l, R);
              rampLane = l;
            }
            for (let i = 0; i < chain; i++) this.addVan(l, R + i * VAN.L, false, ramp);
            this.blocked[l] = R + chain * VAN.L + 2;
            placed[l] = 'v';
            added++;
          }
          const rest = [0, 1, 2].filter((l) => !placed[l] && this.blocked[l] <= R);
          if (rest.length && d > 0.15 && Math.random() < 0.45) {
            const l = pick(rest);
            this.addBarrier(l, R, barrierType());
            placed[l] = 'b';
          }
          break;
        }
        case 'moving': {
          const cand = free.filter((l) => this.blocked[l] <= R);
          if (!cand.length || vanLanes() >= 2) break;
          const l = pick(cand);
          this.addVan(l, R + 40, true, false);
          this.blocked[l] = R + 40 + VAN.L + 4;
          this.movingUntil[l] = this.blocked[l];
          placed[l] = 'm';
          const rest = [0, 1, 2].filter((k) => !placed[k] && this.blocked[k] <= R);
          if (rest.length > 1 && Math.random() < 0.4) {
            const k = pick(rest);
            this.addBarrier(k, R, barrierType());
            placed[k] = 'b';
          }
          break;
        }
        default:
          break;
      }
    }

    // Coin line leading up to (and over) this row.
    const a = this.prevRowS + 3;
    const b = R + 5;
    const coinable = [0, 1, 2].filter((l) => this.movingUntil[l] <= a);
    let coinLane = -1;
    if (Math.random() < 0.82 && coinable.length) {
      if (rampLane >= 0 && Math.random() < 0.75) coinLane = rampLane;
      else {
        const open = coinable.filter((l) => !placed[l]);
        coinLane = pick(open.length ? open : coinable);
      }
      for (let cs = a; cs <= b; cs += 2.3) {
        const y = this.coinHeight(coinLane, cs);
        if (y !== null) this.addCoin(LANE_X[coinLane], y, cs);
      }
    }

    // Power-ups, mystery boxes, charms and daily letters sit between rows.
    const mid = R - spacing * 0.5;
    const spotLane = () => {
      const opts = shuffle([0, 1, 2]).filter((l) => l !== coinLane && this.coinHeight(l, mid) !== null);
      return opts.length ? opts[0] : -1;
    };
    if (R > 120 && R - this.lastPowerS > this.nextPowerGap) {
      const l = spotLane();
      if (l >= 0) {
        const type = weighted([['magnet', 3], ['lantern', 2], ['shoes', 2.2], ['doubler', 2], ['box', 1.4]]);
        this.addPickup(type, l, mid, this.coinHeight(l, mid));
        this.lastPowerS = R;
        this.nextPowerGap = rand(240, 420);
      }
    } else if (R > 300 && R - this.lastCharmS > this.nextCharmGap) {
      const l = spotLane();
      if (l >= 0) {
        this.addPickup('charm', l, mid, this.coinHeight(l, mid));
        this.lastCharmS = R;
        this.nextCharmGap = rand(1300, 2200);
      }
    } else if (R > 150 && R - this.lastLetterS > this.nextLetterGap && !this.pickups.some((p) => p.type === 'letter')) {
      const letter = this.hooks.nextLetter();
      const l = letter ? spotLane() : -1;
      if (l >= 0) {
        this.addPickup('letter', l, mid, this.coinHeight(l, mid), letter);
        this.lastLetterS = R;
        this.nextLetterGap = rand(450, 800);
      }
    }

    this.prevRowS = R;
    this.nextRowS = R + spacing * rand(0.9, 1.25);
  }

  update(dt, s, speed, time) {
    while (this.nextRowS < s + SPAWN_AHEAD) this.generateRow();

    for (const o of this.obstacles) {
      o.ps0 = o.s0;
      o.ps1 = o.s1;
      if (!o.moving) continue;
      if (!o.active && o.s0 - s < 95) {
        o.active = true;
        o.v = speed * 0.45;
      }
      if (o.active) {
        o.s0 -= o.v * dt;
        o.s1 -= o.v * dt;
        o.mesh.position.z = -(o.s0 + o.s1) / 2;
      }
    }

    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      if (this.obstacles[i].s1 < s - 14) this.removeObstacle(i);
    }
    for (let i = this.coins.length - 1; i >= 0; i--) {
      const c = this.coins[i];
      if (c.s < s - 6) {
        this.scene.remove(c.mesh);
        this.coins.splice(i, 1);
      } else {
        c.mesh.rotation.y = time * 3.2;
      }
    }
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      if (p.s < s - 6) {
        this.scene.remove(p.mesh);
        this.pickups.splice(i, 1);
      } else {
        p.inner.rotation.y = time * 2.2;
        p.mesh.position.y = p.y + Math.sin(time * 3 + p.s) * 0.12;
      }
    }
    this.clearZones = this.clearZones.filter(([, z1]) => z1 > s - 20);
  }

  removeCoin(i) {
    this.scene.remove(this.coins[i].mesh);
    this.coins.splice(i, 1);
  }

  removePickup(i) {
    this.scene.remove(this.pickups[i].mesh);
    this.pickups.splice(i, 1);
  }
}
