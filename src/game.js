import * as THREE from 'three';
import {
  START_SPEED, speedAt, POWERUPS, POWER_KEYS, powerupDuration, SCOOTER_TIME, CHARACTERS, BOARDS,
  DAILY_WORDS, DAILY_REWARD, MAX_MULTIPLIER, UPGRADE_COSTS, MAX_UPGRADE, SHOP_ITEMS, REVIVE_TIME,
} from './config.js';
import { loadSave, persist } from './save.js';
import { Scenery } from './scenery.js';
import { World } from './world.js';
import { Player } from './player.js';
import { Chaser } from './chaser.js';
import { Missions } from './missions.js';
import { Sfx } from './audio.js';
import { UI } from './ui.js';
import { Input } from './input.js';
import { todayKey, hashStr, randInt, weighted, fmt } from './util.js';

const HINTS = [
  { at: 0.8, text: 'Swipe left or right, or use the arrow keys, to switch lanes' },
  { at: 4.6, text: 'Swipe up or press Up to jump barriers and carts' },
  { at: 8.4, text: 'Swipe down or press Down to roll under banners' },
  { at: 12.2, text: 'Double-tap or press E to ride a scooter. It takes one crash for you' },
];

const CRASH_TEXT = {
  van: 'Crashed into a delivery van',
  moving: 'Hit an oncoming van',
  low: 'Tripped over a barrier',
  high: 'Ran into a market banner',
  cart: 'Ran into a noodle cart',
  caught: 'Caught by the patrol drone',
};

export class Game {
  constructor() {
    this.save = loadSave();
    this.rollDaily();
    this.canvas = document.getElementById('scene');
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#0c1030');
    this.scene.fog = new THREE.Fog('#161b40', 48, 190);
    this.camera = new THREE.PerspectiveCamera(62, 1, 0.1, 420);

    this.scene.add(new THREE.HemisphereLight('#8090ff', '#40261a', 1.6));
    this.sun = new THREE.DirectionalLight('#ffd6a0', 1.6);
    this.scene.add(this.sun, this.sun.target);
    this.playerLight = new THREE.PointLight('#ffb36b', 30, 18, 2);
    this.scene.add(this.playerLight);

    this.scenery = new Scenery(this.scene);
    this.world = new World(this.scene, { nextLetter: () => this.nextDailyLetter() });
    this.player = new Player(this.scene);
    this.chaser = new Chaser(this.scene);
    this.sfx = new Sfx();
    this.sfx.muted = this.save.muted;
    this.missions = new Missions(this.save, {
      onComplete: (m) => this.onMissionComplete(m),
      onLevelUp: (mult) => this.onMultiplierUp(mult),
    });

    this.camOffset = new THREE.Vector3(2.4, 2.1, -4.6);
    this.lookOffset = new THREE.Vector3(0, 1.15, 0);
    this.shake = 0;
    this.time = 0;
    this.state = 'menu';

    this.applyCosmetics();
    this.resetRun();
    this.ui = new UI(this);
    this.input = new Input(document.getElementById('app'), (a) => this.onAction(a));

    window.addEventListener('resize', () => this.resize());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.state === 'playing') this.pause();
    });
    this.resize();
    this.ui.showMenu();
    this.clock = new THREE.Clock();
    this.renderer.setAnimationLoop(() => this.frame());
  }

  // ---------- setup ----------

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.portrait = w / h < 1;
    this.camera.fov = this.portrait ? Math.min(84, 62 + (1 - w / h) * 40) : 62;
    this.camera.updateProjectionMatrix();
  }

  charDef(id) {
    return CHARACTERS.find((c) => c.id === id) || CHARACTERS[0];
  }

  boardDef(id) {
    return BOARDS.find((b) => b.id === id) || BOARDS[0];
  }

  applyCosmetics() {
    this.player.setCharacter(this.charDef(this.save.character));
    this.player.setBoard(this.boardDef(this.save.board));
    this.player.setShoes(false);
  }

  previewCharacter(id) {
    this.player.setCharacter(this.charDef(id));
  }

  previewBoard(id) {
    if (id) this.player.setBoard(this.boardDef(id));
    this.player.showScooter(Boolean(id));
  }

  resetRun() {
    this.s = 0;
    this.prevS = 0;
    this.speed = START_SPEED;
    this.score = 0;
    this.runCoins = 0;
    this.runTime = 0;
    this.reviveCount = 0;
    this.power = { magnet: 0, lantern: 0, shoes: 0, doubler: 0 };
    this.powerMax = { magnet: 1, lantern: 1, shoes: 1, doubler: 1 };
    this.scooterT = 0;
    this.invulnT = 0;
    this.lastStumbleS = 0;
    this.dyingT = 0;
    this.reviveT = 0;
    this.countdownT = 0;
    this.deathText = '';
    this.committed = false;
    this.newBest = false;
    this.hintIdx = HINTS.length;
    this.world.reset();
    this.player.reset();
    this.chaser.reset();
    this.scenery.reset(0);
  }

  // ---------- daily word ----------

  rollDaily() {
    const key = todayKey();
    if (this.save.daily.date !== key) this.save.daily = { date: key, found: 0, done: false };
  }

  dailyWord() {
    return DAILY_WORDS[hashStr(this.save.daily.date) % DAILY_WORDS.length];
  }

  nextDailyLetter() {
    this.rollDaily();
    if (this.save.daily.done) return null;
    return this.dailyWord()[this.save.daily.found] || null;
  }

  // ---------- flow ----------

  multiplier() {
    return Math.min(MAX_MULTIPLIER, 1 + this.save.missionLevel);
  }

  startRun() {
    this.sfx.ensure();
    this.rollDaily();
    this.resetRun();
    this.applyCosmetics();
    this.missions.startRun();
    this.hintIdx = this.save.tutorialDone ? HINTS.length : 0;
    this.state = 'playing';
    this.ui.showHud();
    this.sfx.startMusic();
  }

  pause() {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.sfx.stopMusic();
    this.ui.showPause();
  }

  resume() {
    if (this.state !== 'paused') return;
    this.state = 'playing';
    this.countdownT = 3;
    this.ui.showHud();
  }

  restart() {
    this.commitRun();
    this.startRun();
  }

  quit() {
    this.commitRun();
    this.toMenu();
  }

  toMenu() {
    this.state = 'menu';
    this.sfx.stopMusic();
    this.resetRun();
    this.applyCosmetics();
    this.ui.showMenu();
  }

  toggleMute() {
    this.save.muted = !this.save.muted;
    this.sfx.ensure();
    this.sfx.setMuted(this.save.muted);
    persist(this.save);
  }

  commitRun() {
    if (this.committed) return;
    this.committed = true;
    this.save.coins += this.runCoins;
    if (this.score > this.save.best) {
      this.save.best = Math.floor(this.score);
      this.newBest = this.score > 0;
    }
    this.save.bestDist = Math.max(this.save.bestDist, Math.floor(this.s));
    this.save.runs += 1;
    this.save.tutorialDone = true;
    persist(this.save);
  }

  reviveCost() {
    return 2 ** this.reviveCount;
  }

  finishRun() {
    this.commitRun();
    this.state = 'over';
    this.sfx.stopMusic();
    this.ui.showGameOver({
      score: this.score,
      dist: this.s,
      coins: this.runCoins,
      best: this.save.best,
      newBest: this.newBest,
      reason: this.deathText,
      mult: this.multiplier(),
    });
  }

  doRevive() {
    if (this.state !== 'revive') return;
    const cost = this.reviveCost();
    if (this.save.charms < cost) {
      this.sfx.denied();
      return;
    }
    this.save.charms -= cost;
    this.reviveCount += 1;
    persist(this.save);
    this.world.removeObstacles(null, this.s - 4, this.s + 50);
    this.player.revive();
    this.chaser.retreat();
    this.invulnT = 3.5;
    this.state = 'playing';
    this.countdownT = 3;
    this.ui.showHud();
    this.sfx.charm();
  }

  // ---------- input ----------

  onAction(a) {
    if (a === 'pause') {
      if (this.state === 'playing' && this.countdownT <= 0) this.pause();
      else if (this.state === 'paused') this.resume();
      return;
    }
    if (a === 'confirm') {
      if (this.state === 'menu' && this.ui.current === 'menu') this.startRun();
      else if (this.state === 'over') this.startRun();
      else if (this.state === 'revive') this.doRevive();
      return;
    }
    if (this.state !== 'playing' || this.countdownT > 0) return;
    const p = this.player;
    switch (a) {
      case 'left':
      case 'right':
        if (p.move(a === 'left' ? -1 : 1)) {
          this.sfx.swoosh();
          this.missions.report('lane', 1);
        }
        break;
      case 'jump':
        if (p.jump()) {
          this.sfx.jump();
          this.missions.report('jump', 1);
        }
        break;
      case 'roll':
        if (p.roll()) {
          this.sfx.roll();
          this.missions.report('roll', 1);
        }
        break;
      case 'scooter':
        this.useScooter();
        break;
      default:
        break;
    }
  }

  useScooter() {
    if (this.state !== 'playing' || this.scooterT > 0 || this.player.dead) return;
    if (this.save.scooters <= 0) {
      this.sfx.denied();
      this.ui.toast('No scooters left. Get more in the shop');
      return;
    }
    this.save.scooters -= 1;
    this.scooterT = SCOOTER_TIME;
    this.player.showScooter(true);
    this.sfx.scooter();
    this.missions.report('scooter', 1);
    persist(this.save);
  }

  // ---------- events ----------

  onMissionComplete(m) {
    this.sfx.mission();
    this.ui.toast(`Mission complete: ${m.label}`, 'good');
    persist(this.save);
  }

  onMultiplierUp(mult) {
    this.ui.toast(`Score multiplier is now x${mult}`, 'gold');
    persist(this.save);
  }

  activatePower(type) {
    const dur = powerupDuration(type, this.save.upgrades[type]);
    this.power[type] = dur;
    this.powerMax[type] = dur;
    this.sfx.powerup();
    this.missions.report('powerup', 1);
    if (type === 'magnet') this.missions.report('magnet', 1);
    if (type === 'shoes') this.player.setShoes(true);
    if (type === 'lantern') {
      this.missions.report('lantern', 1);
      this.player.startFly();
      const endS = this.s + this.speed * dur + 6;
      this.world.removeObstacles(null, endS - 12, endS + 55);
      this.world.addClearZone(endS - 12, endS + 55);
      this.world.spawnSkyCoins(this.s + 14, endS - 10);
    }
    this.ui.toast(POWERUPS[type].name, 'power');
  }

  onPowerEnd(type) {
    if (type === 'shoes') this.player.setShoes(false);
    if (type === 'lantern') {
      this.player.endFly();
      this.invulnT = Math.max(this.invulnT, 1.8);
      this.world.removeObstacles(null, this.s - 2, this.s + 14);
    }
    this.sfx.powerdown();
  }

  openBox() {
    this.missions.report('box', 1);
    const prize = weighted([['coins', 55], ['scooter', 20], ['charm', 13], ['jackpot', 12]]);
    if (prize === 'coins' || prize === 'jackpot') {
      const n = prize === 'jackpot' ? 1000 : randInt(3, 12) * 50;
      this.runCoins += n;
      this.ui.toast(`Mystery box: ${fmt(n)} coins`, 'gold');
    } else if (prize === 'scooter') {
      this.save.scooters += 1;
      this.ui.toast('Mystery box: a scooter', 'gold');
    } else {
      this.save.charms += 1;
      this.ui.toast('Mystery box: a jade charm', 'gold');
    }
    this.sfx.buy();
    persist(this.save);
  }

  collectLetter(letter) {
    this.rollDaily();
    const d = this.save.daily;
    if (d.done) return;
    const word = this.dailyWord();
    if (word[d.found] !== letter) return;
    d.found += 1;
    this.sfx.charm();
    if (d.found >= word.length) {
      d.done = true;
      this.save.charms += DAILY_REWARD.charms;
      this.runCoins += DAILY_REWARD.coins;
      this.ui.toast(`Daily word ${word} complete: ${DAILY_REWARD.charms} charms and ${DAILY_REWARD.coins} coins`, 'gold');
    } else {
      this.ui.toast(`Letter ${letter} found`, 'power');
    }
    persist(this.save);
  }

  stumble() {
    this.lastStumbleS = this.s;
    this.shake = 0.3;
    this.ui.flash();
    if (this.chaser.stumble()) {
      this.die('caught');
      return;
    }
    this.sfx.stumble();
    this.sfx.alarm();
  }

  handleCrash(o) {
    if (this.scooterT > 0) {
      this.scooterT = 0;
      this.player.showScooter(false);
      this.invulnT = 1.6;
      this.world.removeObstacles(o.lane, this.s - 2, this.s + 35);
      this.sfx.smash();
      this.shake = 0.35;
      this.ui.flash();
      this.ui.toast('Your scooter took the hit');
      return;
    }
    this.die(o.moving ? 'moving' : o.kind);
  }

  die(kind) {
    this.deathText = CRASH_TEXT[kind] || 'Crashed';
    this.state = 'dying';
    this.dyingT = 1.3;
    this.player.die(kind);
    this.chaser.catch();
    this.scooterT = 0;
    for (const k of POWER_KEYS) this.power[k] = 0;
    this.player.setShoes(false);
    this.sfx.crash();
    this.sfx.stopMusic();
    this.shake = 0.6;
    this.ui.flash();
  }

  // ---------- shop ----------

  canAfford(price, cur) {
    return (cur === 'charms' ? this.save.charms : this.save.coins) >= price;
  }

  spend(price, cur) {
    if (!this.canAfford(price, cur)) {
      this.sfx.denied();
      return false;
    }
    if (cur === 'charms') this.save.charms -= price;
    else this.save.coins -= price;
    this.sfx.buy();
    return true;
  }

  buyCharacter(id) {
    const c = this.charDef(id);
    if (this.save.ownedCharacters.includes(id) || !this.spend(c.price, c.cur)) return;
    this.save.ownedCharacters.push(id);
    this.save.character = id;
    persist(this.save);
    this.applyCosmetics();
  }

  selectCharacter(id) {
    if (!this.save.ownedCharacters.includes(id)) return;
    this.save.character = id;
    persist(this.save);
    this.applyCosmetics();
  }

  buyBoard(id) {
    const b = this.boardDef(id);
    if (this.save.ownedBoards.includes(id) || !this.spend(b.price, b.cur)) return;
    this.save.ownedBoards.push(id);
    this.save.board = id;
    persist(this.save);
    this.previewBoard(id);
  }

  selectBoard(id) {
    if (!this.save.ownedBoards.includes(id)) return;
    this.save.board = id;
    persist(this.save);
    this.previewBoard(id);
  }

  upgrade(type) {
    const lvl = this.save.upgrades[type];
    if (lvl >= MAX_UPGRADE || !this.spend(UPGRADE_COSTS[lvl], 'coins')) return;
    this.save.upgrades[type] = lvl + 1;
    persist(this.save);
  }

  buyItem(id) {
    const item = SHOP_ITEMS.find((i) => i.id === id);
    if (!item || !this.spend(item.price, item.cur)) return null;
    let result = '';
    if (id === 'scooter1') this.save.scooters += 1;
    else if (id === 'scooter5') this.save.scooters += 5;
    else if (id === 'charm') this.save.charms += 1;
    else if (id === 'box') {
      const prize = weighted([['coins', 60], ['scooter', 25], ['charm', 15]]);
      if (prize === 'coins') {
        const n = randInt(4, 24) * 50;
        this.save.coins += n;
        result = `${fmt(n)} coins`;
      } else if (prize === 'scooter') {
        this.save.scooters += 2;
        result = '2 scooters';
      } else {
        this.save.charms += 1;
        result = 'a jade charm';
      }
    }
    persist(this.save);
    return result;
  }

  // ---------- frame loop ----------

  frame() {
    const dt = Math.min(this.clock.getDelta(), 1 / 20);
    this.time += dt;
    switch (this.state) {
      case 'playing':
        this.updatePlaying(dt);
        break;
      case 'dying':
        this.updateDying(dt);
        break;
      case 'revive':
        this.reviveT -= dt;
        this.ui.updateRevive(this.reviveT / REVIVE_TIME);
        if (this.reviveT <= 0) this.finishRun();
        break;
      default:
        break;
    }
    const mode = this.state === 'menu' ? 'menu' : 'play';
    this.player.animate(this.state === 'paused' ? 0 : dt, this.s, this.speed, this.time, mode);
    this.updateCamera(dt, mode);
    this.scenery.update(this.s, this.camera);
    this.renderer.render(this.scene, this.camera);
  }

  updatePlaying(dt) {
    if (this.countdownT > 0) {
      const prev = Math.ceil(this.countdownT);
      this.countdownT -= dt;
      const now = Math.ceil(this.countdownT);
      this.ui.countdown(now > 0 ? now : null);
      if (now !== prev) {
        if (now > 0) this.sfx.tick();
        else {
          this.sfx.go();
          this.sfx.startMusic();
        }
      }
      this.chaser.update(dt, this.player, this.s, this.time);
      return;
    }

    this.runTime += dt;
    const p = this.player;
    this.speed = speedAt(this.s);
    this.prevS = this.s;
    this.s += this.speed * dt;

    for (const k of POWER_KEYS) {
      if (this.power[k] > 0) {
        this.power[k] -= dt;
        if (this.power[k] <= 0) {
          this.power[k] = 0;
          this.onPowerEnd(k);
        }
      }
    }
    if (this.scooterT > 0) {
      this.scooterT -= dt;
      if (this.scooterT <= 0) {
        this.scooterT = 0;
        p.showScooter(false);
        this.sfx.powerdown();
      }
    }
    if (this.invulnT > 0) this.invulnT -= dt;

    this.world.update(dt, this.s, this.speed, this.time);
    const wasGrounded = p.grounded;
    const res = p.update(dt, this.s, this.prevS, this.world, this.invulnT > 0);
    if (!wasGrounded && p.grounded && !p.flying) this.sfx.land();
    if (res.roof > 0) this.missions.report('roof', res.roof);
    if (res.bump) this.stumble();
    if (this.state !== 'playing') return;
    if (res.crash) {
      this.handleCrash(res.crash);
      if (this.state !== 'playing') return;
    }

    this.collect(dt);

    const mult = this.multiplier() * (this.power.doubler > 0 ? 2 : 1);
    this.score += (this.s - this.prevS) * mult;
    this.missions.report('dist', this.s);
    this.missions.report('score', this.score);
    this.missions.report('clean', this.s - this.lastStumbleS);

    this.chaser.update(dt, p, this.s, this.time);

    if (this.hintIdx < HINTS.length && this.runTime >= HINTS[this.hintIdx].at) {
      this.ui.hint(HINTS[this.hintIdx].text);
      this.hintIdx += 1;
    }
    this.ui.updateHud();
  }

  collect(dt) {
    const p = this.player;
    const px = p.x;
    const py = p.y + 0.9;
    const s = this.s;
    const ps = this.prevS;
    const coins = this.world.coins;
    const magnet = this.power.magnet > 0;
    const k = Math.min(1, dt * 14);
    for (let i = coins.length - 1; i >= 0; i--) {
      const c = coins[i];
      const ds = c.s - s;
      if (ds > 22 || ds < -4) continue;
      if (magnet && !c.mag && ds < 16 && ds > -1.5) c.mag = true;
      if (c.mag) {
        c.x += (px - c.x) * k;
        c.y += (py - c.y) * k;
        c.s += (s - c.s) * k;
        c.mesh.position.set(c.x, c.y, -c.s);
      }
      const inS = c.s > ps - 1 && c.s < s + 1;
      if (inS && Math.abs(c.x - px) < 1.0 && Math.abs(c.y - py) < 1.3) {
        this.world.removeCoin(i);
        this.runCoins += 1;
        this.sfx.coin();
        this.missions.report('coin', 1);
      }
    }
    const pk = this.world.pickups;
    for (let i = pk.length - 1; i >= 0; i--) {
      const it = pk[i];
      const inS = it.s > ps - 1.1 && it.s < s + 1.1;
      if (!inS || Math.abs(it.x - px) > 1.1 || Math.abs(it.mesh.position.y - py) > 1.5) continue;
      this.world.removePickup(i);
      if (it.type in POWERUPS) this.activatePower(it.type);
      else if (it.type === 'box') this.openBox();
      else if (it.type === 'charm') {
        this.save.charms += 1;
        this.sfx.charm();
        this.ui.toast('Jade charm', 'power');
        persist(this.save);
      } else if (it.type === 'letter') this.collectLetter(it.letter);
    }
  }

  updateDying(dt) {
    this.dyingT -= dt;
    this.player.updateDeath(dt, this.world, this.s);
    this.chaser.update(dt, this.player, this.s, this.time);
    if (this.dyingT > 0) return;
    if (this.save.charms >= this.reviveCost()) {
      this.state = 'revive';
      this.reviveT = REVIVE_TIME;
      this.ui.showRevive(this.reviveCost());
    } else {
      this.finishRun();
    }
  }

  updateCamera(dt, mode) {
    const p = this.player;
    const tOff = new THREE.Vector3();
    const tLook = new THREE.Vector3();
    if (mode === 'menu') {
      // Frame the runner beside whatever panel is open.
      const view = this.ui ? this.ui.current : 'menu';
      const sheet = view === 'shop' || view === 'missions';
      if (this.portrait) {
        if (sheet) {
          tOff.set(0.6, 1.1, -6.4);
          tLook.set(0.3, -2.0, 0);
        } else {
          tOff.set(0.6, 1.5, -5.4);
          tLook.set(0.3, 1.0, 0);
        }
      } else {
        const x = sheet ? -1.7 : 1.7;
        tOff.set(x, 1.45, -4.2);
        tLook.set(x, 1.05, 0);
      }
    } else {
      const back = this.portrait ? 9.4 : 7.4;
      const up = this.portrait ? 4.8 : 3.9;
      tOff.set(p.x * 0.6 - p.x, up + p.y * 0.72 - p.y, back);
      tLook.set(p.x * 0.75 - p.x, 1.25 + p.y * 0.72 - p.y, -14);
    }
    const k = 1 - Math.exp(-dt * (mode === 'menu' ? 3 : 7));
    this.camOffset.lerp(tOff, k);
    this.lookOffset.lerp(tLook, k);
    const base = new THREE.Vector3(p.x, p.y, -this.s);
    const pos = base.clone().add(this.camOffset);
    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt);
      pos.x += (Math.random() - 0.5) * this.shake * 0.5;
      pos.y += (Math.random() - 0.5) * this.shake * 0.5;
    }
    this.camera.position.copy(pos);
    this.camera.lookAt(base.clone().add(this.lookOffset));

    this.sun.position.set(p.x - 8, 16, -this.s + 8);
    this.sun.target.position.set(p.x, 0, -this.s - 10);
    if (mode === 'menu') this.playerLight.position.set(p.x + 0.8, 2.6, -this.s - 2.8);
    else this.playerLight.position.set(p.x, p.y + 3.2, -this.s + 2.5);
  }
}

