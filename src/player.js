import * as THREE from 'three';
import {
  LANE_X, GRAVITY, JUMP_V, SHOES_JUMP_V, SLAM_V, ROLL_TIME, PLAYER_H, ROLL_H, PHW, PHD,
  LANE_SWITCH_SPEED, FLY_HEIGHT,
} from './config.js';
import { buildCharacter, buildScooter, buildSkyLantern } from './models.js';

export class Player {
  constructor(scene) {
    this.root = new THREE.Group();
    scene.add(this.root);
    this.shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.5, 24),
      new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.4, depthWrite: false }),
    );
    this.shadow.rotation.x = -Math.PI / 2;
    scene.add(this.shadow);
    this.model = null;
    this.scooter = null;
    this.skyLantern = buildSkyLantern();
    this.skyLantern.position.set(0, 3.3, 0);
    this.skyLantern.visible = false;
    this.root.add(this.skyLantern);
    this.reset();
  }

  setCharacter(def) {
    if (this.model) this.root.remove(this.model.root);
    this.model = buildCharacter(def);
    this.root.add(this.model.root);
  }

  setBoard(def) {
    if (this.scooter) this.root.remove(this.scooter);
    this.scooter = buildScooter(def);
    this.scooter.visible = this.onScooter;
    this.root.add(this.scooter);
  }

  reset() {
    this.lane = 1;
    this.prevLane = 1;
    this.x = 0;
    this.prevX = 0;
    this.y = 0;
    this.vy = 0;
    this.ground = 0;
    this.grounded = true;
    this.airT = 0;
    this.rollT = 0;
    this.phase = 0;
    this.dead = false;
    this.deathKind = '';
    this.deathT = 0;
    this.knock = 0;
    this.flying = false;
    this.onScooter = false;
    this.shoes = false;
    this.stumbleT = 0;
    this.landT = 0;
    this.showScooter(false);
    this.skyLantern.visible = false;
    if (this.model) {
      this.model.body.rotation.set(0, 0, 0);
      this.model.root.rotation.set(0, 0, 0);
      this.model.root.position.set(0, 0, 0);
    }
  }

  showScooter(on) {
    this.onScooter = on;
    if (this.scooter) this.scooter.visible = on;
  }

  setShoes(on) {
    this.shoes = on;
    if (this.model) for (const s of this.model.springs) s.visible = on;
  }

  // ---------- actions ----------

  move(dir) {
    if (this.dead) return false;
    const n = this.lane + dir;
    if (n < 0 || n > 2) return false;
    this.prevLane = this.lane;
    this.lane = n;
    return true;
  }

  jump() {
    if (this.dead || this.flying) return false;
    if (!(this.grounded || this.airT < 0.1)) return false;
    this.vy = this.shoes ? SHOES_JUMP_V : JUMP_V;
    this.grounded = false;
    this.airT = 1;
    this.rollT = 0;
    return true;
  }

  roll() {
    if (this.dead || this.flying) return false;
    if (!this.grounded) this.vy = Math.min(this.vy, SLAM_V);
    this.rollT = ROLL_TIME;
    return true;
  }

  startFly() {
    this.flying = true;
    this.rollT = 0;
    this.skyLantern.visible = true;
  }

  endFly() {
    this.flying = false;
    this.vy = 0;
    this.skyLantern.visible = false;
  }

  die(kind) {
    this.dead = true;
    this.deathKind = kind;
    this.deathT = 0;
    this.knock = 0;
    this.rollT = 0;
    if (kind !== 'caught') this.vy = 5;
    this.showScooter(false);
    this.skyLantern.visible = false;
  }

  revive() {
    this.dead = false;
    this.deathT = 0;
    this.knock = 0;
    this.vy = 0;
    this.lane = Math.round((this.x + LANE_X[2]) / LANE_X[2]);
    this.lane = Math.max(0, Math.min(2, this.lane));
    this.prevLane = this.lane;
    if (this.model) {
      this.model.body.rotation.set(0, 0, 0);
      this.model.root.rotation.set(0, 0, 0);
    }
  }

  // ---------- simulation ----------

  // Returns { crash: obstacle|null, bump: bool, roof: metres run on a roof this frame }.
  update(dt, s, prevS, world, invuln) {
    const out = { crash: null, bump: false, roof: 0 };
    this.prevX = this.x;
    const tx = LANE_X[this.lane];
    const dx = tx - this.x;
    const step = LANE_SWITCH_SPEED * dt;
    this.x = Math.abs(dx) <= step ? tx : this.x + Math.sign(dx) * step;

    if (this.rollT > 0) this.rollT -= dt;
    if (this.stumbleT > 0) this.stumbleT -= dt;
    if (this.landT > 0) this.landT -= dt;

    if (this.flying) {
      this.y += (FLY_HEIGHT - this.y) * Math.min(1, dt * 3);
      this.vy = 0;
      this.grounded = false;
      this.ground = world.groundAt(this.x, s, 0);
    } else {
      const ground = world.groundAt(this.x, s, this.y);
      this.vy -= GRAVITY * dt;
      this.y += this.vy * dt;
      if (this.y <= ground) {
        if (!this.grounded && this.vy < -8) this.landT = 0.14;
        this.y = ground;
        if (this.vy < 0) this.vy = 0;
        this.grounded = true;
        this.airT = 0;
      } else {
        this.grounded = false;
        this.airT += dt;
      }
      this.ground = ground;
      if (this.grounded && ground > 2) out.roof = s - prevS;
    }

    if (invuln || this.flying) return out;

    const h = this.rollT > 0 ? ROLL_H : PLAYER_H;
    for (const o of world.obstacles) {
      if (!o.solid) continue;
      if (Math.abs(o.x - this.x) >= o.hw + PHW) continue;
      // Swept along the track so fast frames cannot skip thin barriers.
      if (s + PHD <= o.s0 || prevS - PHD >= o.s1) continue;
      if (this.y >= o.yt - 0.06 || this.y + h <= o.yb) continue;
      const prevXOverlap = Math.abs(o.x - this.prevX) < o.hw + PHW;
      const prevZOverlap = !(prevS + PHD <= o.ps0 || prevS - PHD >= o.ps1);
      if (prevZOverlap && !prevXOverlap) {
        // Ran into the side while switching lanes: bounce back and stumble.
        this.lane = this.prevLane;
        this.x = this.prevX;
        this.stumbleT = 0.5;
        out.bump = true;
      } else {
        out.crash = o;
      }
      break;
    }
    return out;
  }

  updateDeath(dt, world, s) {
    this.deathT += dt;
    if (this.deathKind !== 'caught') {
      const ground = world.groundAt(this.x, s, this.y);
      this.vy -= GRAVITY * dt;
      this.y += this.vy * dt;
      if (this.y < ground) {
        this.y = ground;
        this.vy = 0;
      }
      this.knock = Math.min(1.4, this.knock + dt * 5);
    }
  }

  // ---------- visuals ----------

  animate(dt, s, speed, time, mode) {
    const m = this.model;
    if (!m) return;
    const tx = LANE_X[this.lane];
    this.root.position.set(this.x, this.y, -s + this.knock);
    this.root.rotation.z = (this.x - tx) * 0.08;
    this.root.rotation.y = mode === 'menu' ? 0.35 + Math.sin(time * 0.6) * 0.2 : (this.x - tx) * 0.06;

    const body = m.body;
    body.position.set(0, 0.85, 0);
    body.rotation.set(0, 0, 0);
    m.root.scale.set(1, 1, 1);
    m.root.position.y = this.onScooter ? 0.24 : 0;
    m.head.rotation.set(0, 0, 0);

    const set = (aL, aR, lL, lR) => {
      m.armL.rotation.set(aL, 0, 0);
      m.armR.rotation.set(aR, 0, 0);
      m.legL.rotation.set(lL, 0, 0);
      m.legR.rotation.set(lR, 0, 0);
    };

    if (mode === 'menu') {
      const b = Math.sin(time * 2) * 0.03;
      body.position.y = 0.85 + b;
      set(Math.sin(time * 2) * 0.08, -Math.sin(time * 2) * 0.08, 0, 0);
      m.armR.rotation.z = -0.15;
      m.armL.rotation.z = 0.15;
      m.head.rotation.y = Math.sin(time * 0.7) * 0.3;
    } else if (this.dead) {
      if (this.deathKind === 'caught') {
        set(-2.9, -2.9, 0, 0);
        body.rotation.x = 0.1;
      } else {
        const t = Math.min(1, this.deathT * 3);
        body.rotation.x = t * 1.35;
        body.position.y = 0.85 - t * 0.45;
        set(-2.2 * t, -1.6 * t, -0.6 * t, 0.3 * t);
      }
    } else if (this.flying) {
      const sw = Math.sin(time * 3) * 0.25;
      set(-2.9, -2.9, sw - 0.2, -sw - 0.2);
    } else if (this.rollT > 0) {
      const p = 1 - this.rollT / 0.62;
      body.position.y = 0.55;
      body.rotation.x = -p * Math.PI * 2;
      m.root.scale.set(0.82, 0.82, 0.82);
      set(-2.4, -2.4, -1.7, -1.7);
    } else if (this.onScooter && this.grounded) {
      const b = Math.sin(time * 12) * 0.02;
      body.position.y = 0.8 + b;
      body.rotation.x = -0.12;
      set(-1.25, -1.25, -0.25, 0.35);
    } else if (!this.grounded) {
      const up = this.vy > 0;
      set(up ? -2.6 : -1.8, up ? -0.4 : -1.2, up ? -1.1 : -0.5, up ? 0.5 : 0.2);
      body.rotation.x = up ? -0.15 : 0.05;
    } else {
      this.phase += dt * speed * 0.62;
      const sw = Math.sin(this.phase);
      set(sw * 0.9, -sw * 0.9, -sw * 0.95, sw * 0.95);
      body.position.y = 0.85 + Math.abs(Math.cos(this.phase)) * 0.06;
      body.rotation.x = -0.1;
    }

    if (this.landT > 0) m.root.scale.set(1.08, 0.86, 1.08);
    if (this.stumbleT > 0 && !this.dead) body.rotation.z = Math.sin(time * 40) * 0.25 * (this.stumbleT / 0.5);

    if (this.skyLantern.visible) this.skyLantern.rotation.y = time * 0.8;

    const above = Math.max(0, this.y - this.ground);
    const sc = 1 / (1 + above * 0.35);
    this.shadow.position.set(this.x, this.ground + 0.03, -s + this.knock);
    this.shadow.scale.set(sc, sc, sc);
    this.shadow.material.opacity = 0.4 * sc;
  }
}
