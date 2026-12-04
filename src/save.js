// Local save data. Everything lives in localStorage on this device.

const KEY = 'lantern-dash-save-v1';

const DEFAULTS = {
  coins: 0,
  charms: 1,
  scooters: 3,
  best: 0,
  bestDist: 0,
  runs: 0,
  missionLevel: 0,
  missionProgress: [0, 0, 0],
  missionDone: [false, false, false],
  upgrades: { magnet: 0, lantern: 0, shoes: 0, doubler: 0 },
  ownedCharacters: ['mika'],
  ownedBoards: ['classic'],
  character: 'mika',
  board: 'classic',
  muted: false,
  tutorialDone: false,
  daily: { date: '', found: 0, done: false },
};

function sanitize(def, val) {
  if (Array.isArray(def)) {
    if (!Array.isArray(val)) return structuredClone(def);
    const type = def.length ? typeof def[0] : null;
    if (type && !val.every((v) => typeof v === type)) return structuredClone(def);
    if (def.length === 3 && val.length !== 3 && type !== 'string') return structuredClone(def);
    return val.slice();
  }
  if (def && typeof def === 'object') {
    const out = {};
    const src = val && typeof val === 'object' && !Array.isArray(val) ? val : {};
    for (const k of Object.keys(def)) out[k] = sanitize(def[k], src[k]);
    return out;
  }
  if (typeof val !== typeof def) return def;
  if (typeof def === 'number' && !Number.isFinite(val)) return def;
  return val;
}

export function loadSave() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return structuredClone(DEFAULTS);
    return sanitize(DEFAULTS, JSON.parse(raw));
  } catch {
    return structuredClone(DEFAULTS);
  }
}

export function persist(save) {
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch {
    // Storage can be unavailable (private mode). The game keeps working for this session.
  }
}
