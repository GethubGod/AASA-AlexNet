import { ICON } from './icons.js';
import {
  CHARACTERS, BOARDS, POWERUPS, POWER_KEYS, UPGRADE_COSTS, MAX_UPGRADE, SHOP_ITEMS, powerupDuration,
  DAILY_REWARD, SCOOTER_TIME,
} from './config.js';
import { fmt } from './util.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const price = (p, cur) => `<span class="price">${cur === 'charms' ? ICON.charm : ICON.coin}${fmt(p)}</span>`;

export class UI {
  constructor(game) {
    this.g = game;
    this.root = document.getElementById('ui');
    this.root.innerHTML = `
      <div class="hud" id="hud" hidden>
        <div class="hud-top">
          <div class="hud-score">
            <div class="score" id="h-score">0</div>
            <div class="hud-meta"><span class="mult" id="h-mult">x1</span><span id="h-dist">0 m</span></div>
          </div>
          <div class="hud-right">
            <div class="pill"><span class="ic coin">${ICON.coin}</span><span id="h-coins">0</span></div>
            <div class="pill"><span class="ic charm">${ICON.charm}</span><span id="h-charms">0</span></div>
            <button class="icon-btn" data-act="pause" aria-label="Pause">${ICON.pause}</button>
          </div>
        </div>
        <div class="hud-powers" id="h-powers"></div>
        <div class="hud-word" id="h-word"></div>
        <button class="scooter-btn" data-act="scooter" id="h-scooter" aria-label="Ride scooter">
          <span class="ic">${ICON.scooter}</span>
          <span class="sc-text"><span class="sc-label">Scooter</span><span class="sc-sub" id="h-sc-sub">Double-tap or E</span></span>
          <span class="sc-count" id="h-sc-count">0</span>
          <span class="sc-bar"><i id="h-sc-bar"></i></span>
        </button>
        <div class="toasts" id="toasts"></div>
        <div class="hint" id="hint"></div>
        <div class="countdown" id="countdown"></div>
        <div class="alert" id="h-alert">Patrol drone is right behind you</div>
      </div>
      <div class="flash" id="flash"></div>
      <section class="screen menu" id="s-menu" hidden></section>
      <section class="screen sheet" id="s-shop" hidden></section>
      <section class="screen sheet" id="s-missions" hidden></section>
      <section class="screen center" id="s-pause" hidden></section>
      <section class="screen center" id="s-revive" hidden></section>
      <section class="screen center" id="s-over" hidden></section>
    `;
    const $ = (id) => document.getElementById(id);
    this.el = {
      hud: $('hud'), score: $('h-score'), mult: $('h-mult'), dist: $('h-dist'), coins: $('h-coins'), charms: $('h-charms'),
      powers: $('h-powers'), word: $('h-word'), scooter: $('h-scooter'), scCount: $('h-sc-count'), scBar: $('h-sc-bar'),
      scSub: $('h-sc-sub'), toasts: $('toasts'), hint: $('hint'), countdown: $('countdown'), flash: $('flash'), alert: $('h-alert'),
    };
    this.screens = {
      menu: $('s-menu'), shop: $('s-shop'), missions: $('s-missions'), pause: $('s-pause'), revive: $('s-revive'), over: $('s-over'),
    };
    this.current = null;
    this.shopTab = 'runners';
    this.missionsReturn = 'menu';
    this.last = {};
    this.powerKey = '';

    this.root.addEventListener('click', (e) => {
      const b = e.target instanceof Element ? e.target.closest('[data-act]') : null;
      if (!b || b.disabled) return;
      this.g.sfx.ensure();
      if (b.dataset.act !== 'scooter') this.g.sfx.click();
      this.handle(b.dataset.act, b.dataset.id);
    });
  }

  // ---------- routing ----------

  show(name) {
    this.current = name;
    for (const [k, el] of Object.entries(this.screens)) el.hidden = k !== name;
  }

  handle(act, id) {
    const g = this.g;
    switch (act) {
      case 'play':
      case 'again':
        g.startRun();
        break;
      case 'pause': g.pause(); break;
      case 'resume': g.resume(); break;
      case 'restart': g.restart(); break;
      case 'quit': g.quit(); break;
      case 'menu': g.toMenu(); break;
      case 'revive': g.doRevive(); break;
      case 'skip': g.finishRun(); break;
      case 'scooter': g.useScooter(); break;
      case 'sound':
        g.toggleMute();
        this.renderMenu();
        break;
      case 'missions':
        this.missionsReturn = g.state === 'over' ? 'over' : 'menu';
        this.showMissions();
        break;
      case 'missions-back':
        if (this.missionsReturn === 'over') this.show('over');
        else this.showMenu();
        break;
      case 'shop':
        this.showShop('runners');
        break;
      case 'shop-back':
        g.applyCosmetics();
        g.player.showScooter(false);
        this.showMenu();
        break;
      case 'tab':
        this.showShop(id);
        break;
      case 'preview-char':
        g.previewCharacter(id);
        break;
      case 'buy-char': g.buyCharacter(id); this.renderShop(); break;
      case 'select-char': g.selectCharacter(id); this.renderShop(); break;
      case 'preview-board': g.previewBoard(id); break;
      case 'buy-board': g.buyBoard(id); this.renderShop(); break;
      case 'select-board': g.selectBoard(id); this.renderShop(); break;
      case 'upgrade': g.upgrade(id); this.renderShop(); break;
      case 'buy-item': {
        const r = g.buyItem(id);
        this.renderShop();
        if (r) this.shopNote(`Mystery box: ${r}`);
        break;
      }
      default:
        break;
    }
  }

  // ---------- menu ----------

  showMenu() {
    this.el.hud.hidden = true;
    this.renderMenu();
    this.show('menu');
  }

  currencyRow() {
    const s = this.g.save;
    return `
      <div class="pill"><span class="ic coin">${ICON.coin}</span>${fmt(s.coins)}</div>
      <div class="pill"><span class="ic charm">${ICON.charm}</span>${fmt(s.charms)}</div>
      <div class="pill"><span class="ic">${ICON.scooter}</span>${fmt(s.scooters)}</div>`;
  }

  renderMenu() {
    const g = this.g;
    const s = g.save;
    const done = s.missionDone.filter(Boolean).length;
    this.screens.menu.innerHTML = `
      <div class="menu-top">
        <div class="row">${this.currencyRow()}</div>
        <button class="icon-btn" data-act="sound" aria-label="${s.muted ? 'Turn sound on' : 'Turn sound off'}">${s.muted ? ICON.mute : ICON.volume}</button>
      </div>
      <div class="menu-title">
        <h1>Lantern Dash</h1>
        <p>Outrun the patrol drone through the night market.</p>
      </div>
      <div class="menu-bottom panel">
        <div class="menu-stats">
          <div><span class="label">Best score</span><strong>${fmt(s.best)}</strong></div>
          <div><span class="label">Multiplier</span><strong>x${g.multiplier()}</strong></div>
          <div><span class="label">Runner</span><strong>${esc(g.charDef(s.character).name)}</strong></div>
        </div>
        <button class="btn primary big" data-act="play">${ICON.play}<span>Play</span></button>
        <div class="row two">
          <button class="btn" data-act="missions">${ICON.target}<span>Missions</span><span class="tag">${done}/3</span></button>
          <button class="btn" data-act="shop">${ICON.bag}<span>Shop</span></button>
        </div>
        <p class="controls">Arrows or swipe to move. Up jumps, Down rolls. E or double-tap rides a scooter. P pauses.</p>
      </div>`;
  }

  // ---------- missions ----------

  missionList() {
    const m = this.g.missions;
    const s = this.g.save;
    return m.list.map((mi, i) => {
      const done = s.missionDone[i];
      const p = m.progress(i);
      const pct = Math.round((p / mi.target) * 100);
      return `
        <li class="mission ${done ? 'done' : ''}">
          <span class="check">${done ? ICON.check : ''}</span>
          <div class="m-body">
            <div class="m-label">${esc(mi.label)}</div>
            <div class="bar"><i style="width:${pct}%"></i></div>
          </div>
          <span class="m-count">${fmt(p)} / ${fmt(mi.target)}</span>
        </li>`;
    }).join('');
  }

  dailyCard() {
    const g = this.g;
    g.rollDaily();
    const word = g.dailyWord();
    const d = g.save.daily;
    const letters = word.split('').map((ch, i) => `<span class="lt ${i < d.found ? 'on' : ''}">${ch}</span>`).join('');
    const note = d.done
      ? 'Complete. A new word arrives tomorrow.'
      : `Collect the letters on the track in order. Reward: ${DAILY_REWARD.charms} charms and ${DAILY_REWARD.coins} coins.`;
    return `<div class="daily"><div class="daily-head">${ICON.letter}<strong>Daily word</strong></div><div class="letters">${letters}</div><p class="muted">${note}</p></div>`;
  }

  showMissions() {
    const g = this.g;
    const mult = g.multiplier();
    this.screens.missions.innerHTML = `
      <div class="sheet-panel">
        <header class="sheet-head">
          <button class="icon-btn" data-act="missions-back" aria-label="Back">${ICON.back}</button>
          <h2>Missions</h2>
          <span></span>
        </header>
        <div class="sheet-body">
          <div class="mult-card">
            <div class="mult-big">x${mult}</div>
            <div>
              <strong>Score multiplier</strong>
              <p class="muted">${mult >= 30 ? 'You have reached the top multiplier.' : `Finish all three missions to reach x${mult + 1}.`}</p>
            </div>
          </div>
          <ul class="missions">${this.missionList()}</ul>
          ${this.dailyCard()}
        </div>
      </div>`;
    this.show('missions');
  }

  // ---------- shop ----------

  showShop(tab) {
    this.shopTab = tab;
    const g = this.g;
    if (tab === 'scooters') g.previewBoard(g.save.board);
    else {
      g.applyCosmetics();
      g.player.showScooter(false);
    }
    this.renderShop();
    this.show('shop');
  }

  shopNote(text) {
    const n = this.screens.shop.querySelector('.shop-note');
    if (!n) return;
    n.textContent = text;
    n.classList.add('show');
    clearTimeout(this.noteTimer);
    this.noteTimer = setTimeout(() => n.classList.remove('show'), 2600);
  }

  renderShop() {
    const g = this.g;
    const s = g.save;
    const tab = this.shopTab;
    const tabs = [['runners', 'Runners'], ['scooters', 'Scooters'], ['powerups', 'Power-ups'], ['items', 'Items']]
      .map(([id, label]) => `<button class="tab ${tab === id ? 'on' : ''}" data-act="tab" data-id="${id}">${label}</button>`).join('');
    let cards = '';
    if (tab === 'runners') {
      cards = CHARACTERS.map((c) => {
        const owned = s.ownedCharacters.includes(c.id);
        const sel = s.character === c.id;
        const action = sel
          ? `<span class="state">${ICON.check}Selected</span>`
          : owned
            ? `<button class="btn small" data-act="select-char" data-id="${c.id}">Select</button>`
            : `<button class="btn small primary" data-act="buy-char" data-id="${c.id}" ${g.canAfford(c.price, c.cur) ? '' : 'disabled'}>${price(c.price, c.cur)}</button>`;
        return `
          <div class="card ${sel ? 'sel' : ''}">
            <button class="card-main" data-act="preview-char" data-id="${c.id}">
              <span class="swatch"><i style="background:${c.top}"></i><i style="background:${c.accent}"></i><i style="background:${c.pants}"></i></span>
              <span class="card-text"><strong>${esc(c.name)}</strong><span class="muted">${esc(c.desc)}</span></span>
            </button>
            <div class="card-action">${action}</div>
          </div>`;
      }).join('');
    } else if (tab === 'scooters') {
      cards = BOARDS.map((b) => {
        const owned = s.ownedBoards.includes(b.id);
        const sel = s.board === b.id;
        const action = sel
          ? `<span class="state">${ICON.check}Selected</span>`
          : owned
            ? `<button class="btn small" data-act="select-board" data-id="${b.id}">Select</button>`
            : `<button class="btn small primary" data-act="buy-board" data-id="${b.id}" ${g.canAfford(b.price, b.cur) ? '' : 'disabled'}>${price(b.price, b.cur)}</button>`;
        return `
          <div class="card ${sel ? 'sel' : ''}">
            <button class="card-main" data-act="preview-board" data-id="${b.id}">
              <span class="swatch"><i style="background:${b.deck}"></i><i style="background:${b.trim}"></i></span>
              <span class="card-text"><strong>${esc(b.name)}</strong><span class="muted">${esc(b.desc)}</span></span>
            </button>
            <div class="card-action">${action}</div>
          </div>`;
      }).join('');
    } else if (tab === 'powerups') {
      cards = POWER_KEYS.map((k) => {
        const p = POWERUPS[k];
        const lvl = s.upgrades[k];
        const pips = Array.from({ length: MAX_UPGRADE }, (_, i) => `<i class="${i < lvl ? 'on' : ''}"></i>`).join('');
        const now = powerupDuration(k, lvl);
        const action = lvl >= MAX_UPGRADE
          ? `<span class="state">${ICON.check}Maxed</span>`
          : `<button class="btn small primary" data-act="upgrade" data-id="${k}" ${g.canAfford(UPGRADE_COSTS[lvl], 'coins') ? '' : 'disabled'}>${price(UPGRADE_COSTS[lvl], 'coins')}</button>`;
        const dur = lvl >= MAX_UPGRADE ? `${now.toFixed(1)} s` : `${now.toFixed(1)} s, next ${powerupDuration(k, lvl + 1).toFixed(1)} s`;
        return `
          <div class="card">
            <div class="card-main static">
              <span class="pu-icon" style="color:${p.color}">${ICON[p.icon]}</span>
              <span class="card-text"><strong>${p.name}</strong><span class="muted">${p.desc} ${dur}</span><span class="pips">${pips}</span></span>
            </div>
            <div class="card-action">${action}</div>
          </div>`;
      }).join('');
    } else {
      cards = SHOP_ITEMS.map((it) => {
        const have = it.id.startsWith('scooter') ? `You have ${s.scooters}` : it.id === 'charm' ? `You have ${s.charms}` : '';
        return `
          <div class="card">
            <div class="card-main static">
              <span class="pu-icon">${ICON[it.icon]}</span>
              <span class="card-text"><strong>${it.name}</strong><span class="muted">${it.desc}${have ? ` ${have}.` : ''}</span></span>
            </div>
            <div class="card-action"><button class="btn small primary" data-act="buy-item" data-id="${it.id}" ${g.canAfford(it.price, it.cur) ? '' : 'disabled'}>${price(it.price, it.cur)}</button></div>
          </div>`;
      }).join('');
    }
    const hint = tab === 'runners' || tab === 'scooters' ? '<p class="muted small-note">Tap a card to preview it.</p>' : '';
    this.screens.shop.innerHTML = `
      <div class="sheet-panel">
        <header class="sheet-head">
          <button class="icon-btn" data-act="shop-back" aria-label="Back">${ICON.back}</button>
          <h2>Shop</h2>
          <div class="row">${this.currencyRow()}</div>
        </header>
        <div class="tabs">${tabs}</div>
        <div class="sheet-body">${hint}<div class="cards">${cards}</div></div>
        <div class="shop-note"></div>
      </div>`;
  }

  // ---------- in-run ----------

  showHud() {
    this.show(null);
    this.el.hud.hidden = false;
    this.el.countdown.textContent = '';
    this.el.toasts.innerHTML = '';
    this.last = {};
    this.powerKey = '';
    this.renderWord();
    this.updateHud();
  }

  setText(key, el, v) {
    if (this.last[key] !== v) {
      this.last[key] = v;
      el.textContent = v;
    }
  }

  renderWord() {
    const g = this.g;
    const d = g.save.daily;
    if (d.done) {
      this.el.word.innerHTML = '';
      return;
    }
    const word = g.dailyWord();
    this.el.word.innerHTML = word.split('').map((ch, i) => `<span class="${i < d.found ? 'on' : ''}">${ch}</span>`).join('');
  }

  updateHud() {
    const g = this.g;
    const doubled = g.power.doubler > 0;
    this.setText('score', this.el.score, fmt(g.score));
    this.setText('mult', this.el.mult, `x${g.multiplier() * (doubled ? 2 : 1)}`);
    this.el.mult.classList.toggle('boost', doubled);
    this.setText('dist', this.el.dist, `${fmt(g.s)} m`);
    this.setText('coins', this.el.coins, fmt(g.runCoins));
    this.setText('charms', this.el.charms, fmt(g.save.charms));
    this.setText('sc', this.el.scCount, String(g.save.scooters));
    const riding = g.scooterT > 0;
    this.el.scooter.classList.toggle('riding', riding);
    this.el.scooter.classList.toggle('empty', !riding && g.save.scooters <= 0);
    this.setText('scsub', this.el.scSub, riding ? `${Math.ceil(g.scooterT)} s left` : 'Double-tap or E');
    this.el.scBar.style.width = `${riding ? (g.scooterT / SCOOTER_TIME) * 100 : 0}%`;
    this.el.alert.classList.toggle('show', g.chaser.close && g.state === 'playing');

    const active = POWER_KEYS.filter((k) => g.power[k] > 0);
    const key = active.join(',');
    if (key !== this.powerKey) {
      this.powerKey = key;
      this.el.powers.innerHTML = active.map((k) => `
        <div class="power" style="--c:${POWERUPS[k].color}">
          <span class="ic">${ICON[POWERUPS[k].icon]}</span>
          <span class="power-bar"><i data-k="${k}"></i></span>
        </div>`).join('');
      this.renderWord();
    }
    for (const bar of this.el.powers.querySelectorAll('i[data-k]')) {
      const k = bar.dataset.k;
      bar.style.width = `${Math.max(0, (g.power[k] / g.powerMax[k]) * 100)}%`;
    }
    const found = g.save.daily.found;
    if (this.last.found !== found) {
      this.last.found = found;
      this.renderWord();
    }
  }

  toast(text, kind = '') {
    const t = document.createElement('div');
    t.className = `toast ${kind}`;
    t.textContent = text;
    this.el.toasts.prepend(t);
    while (this.el.toasts.children.length > 3) this.el.toasts.lastChild.remove();
    setTimeout(() => t.classList.add('out'), 2200);
    setTimeout(() => t.remove(), 2600);
  }

  hint(text) {
    const h = this.el.hint;
    h.textContent = text;
    h.classList.add('show');
    clearTimeout(this.hintTimer);
    this.hintTimer = setTimeout(() => h.classList.remove('show'), 3300);
  }

  countdown(n) {
    this.setText('cd', this.el.countdown, n ? String(n) : '');
  }

  flash() {
    const f = this.el.flash;
    f.classList.remove('on');
    void f.offsetWidth;
    f.classList.add('on');
  }

  pausedBody() {
    return `<ul class="missions compact">${this.missionList()}</ul>`;
  }

  showPause() {
    this.el.hud.hidden = true;
    this.screens.pause.innerHTML = `
      <div class="panel dialog">
        <h2>Paused</h2>
        <p class="muted">Score ${fmt(this.g.score)}, ${fmt(this.g.s)} m</p>
        ${this.pausedBody()}
        <button class="btn primary big" data-act="resume">${ICON.play}<span>Resume</span></button>
        <div class="row two">
          <button class="btn" data-act="restart">${ICON.restart}<span>Restart</span></button>
          <button class="btn" data-act="quit">${ICON.home}<span>Menu</span></button>
        </div>
      </div>`;
    this.show('pause');
  }

  showRevive(cost) {
    const g = this.g;
    this.screens.revive.innerHTML = `
      <div class="panel dialog">
        <h2>Keep running?</h2>
        <p class="muted">${esc(g.deathText)}</p>
        <div class="ring"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="44" class="ring-bg"/><circle cx="50" cy="50" r="44" class="ring-fg" id="revive-ring"/></svg><span class="ring-icon">${ICON.charm}</span></div>
        <button class="btn primary big" data-act="revive">${ICON.charm}<span>Revive for ${cost} ${cost === 1 ? 'charm' : 'charms'}</span></button>
        <p class="muted">You have ${fmt(g.save.charms)} ${g.save.charms === 1 ? 'charm' : 'charms'}</p>
        <button class="btn ghost" data-act="skip">Skip</button>
      </div>`;
    this.reviveRing = document.getElementById('revive-ring');
    this.show('revive');
    this.updateRevive(1);
  }

  updateRevive(frac) {
    if (!this.reviveRing) return;
    const c = 2 * Math.PI * 44;
    this.reviveRing.style.strokeDasharray = `${c}`;
    this.reviveRing.style.strokeDashoffset = `${c * (1 - Math.max(0, frac))}`;
  }

  showGameOver(r) {
    this.el.hud.hidden = true;
    this.screens.over.innerHTML = `
      <div class="panel dialog wide">
        <p class="muted reason">${esc(r.reason)}</p>
        <h2 class="final">${fmt(r.score)}</h2>
        ${r.newBest ? `<div class="badge-best">${ICON.trophy}New best score</div>` : `<p class="muted">Best ${fmt(r.best)}</p>`}
        <div class="stats">
          <div><span class="label">Distance</span><strong>${fmt(r.dist)} m</strong></div>
          <div><span class="label">Coins</span><strong>${fmt(r.coins)}</strong></div>
          <div><span class="label">Multiplier</span><strong>x${r.mult}</strong></div>
        </div>
        <ul class="missions compact">${this.missionList()}</ul>
        <button class="btn primary big" data-act="again">${ICON.restart}<span>Run again</span></button>
        <div class="row two">
          <button class="btn" data-act="missions">${ICON.target}<span>Missions</span></button>
          <button class="btn" data-act="menu">${ICON.home}<span>Menu</span></button>
        </div>
      </div>`;
    this.show('over');
  }
}
