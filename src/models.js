import * as THREE from 'three';
import { MeshMerger } from './merge.js';
import * as TX from './textures.js';
import { VAN, RAMP_L } from './config.js';

// ---------- shared geometry and material caches ----------

const geos = new Map();
const cached = (key, make) => {
  let g = geos.get(key);
  if (!g) {
    g = make();
    geos.set(key, g);
  }
  return g;
};
export const UNIT = new THREE.BoxGeometry(1, 1, 1);
export const box = (w, h, d) => cached(`b${w}|${h}|${d}`, () => new THREE.BoxGeometry(w, h, d));
export const cyl = (rt, rb, h, seg = 16) => cached(`c${rt}|${rb}|${h}|${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg));
export const sph = (r, ws = 16, hs = 12) => cached(`s${r}|${ws}|${hs}`, () => new THREE.SphereGeometry(r, ws, hs));
export const plane = (w, h) => cached(`p${w}|${h}`, () => new THREE.PlaneGeometry(w, h));
export const torus = (r, t, rs = 8, ts = 24, arc = Math.PI * 2) =>
  cached(`t${r}|${t}|${rs}|${ts}|${arc}`, () => new THREE.TorusGeometry(r, t, rs, ts, arc));

const mats = new Map();
export function mat(color, o = {}) {
  const key = color + JSON.stringify(o);
  let m = mats.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0.05, ...o });
    mats.set(key, m);
  }
  return m;
}
export function namedMat(key, make) {
  let m = mats.get(`n:${key}`);
  if (!m) {
    m = make();
    mats.set(`n:${key}`, m);
  }
  return m;
}
export const glow = (color, intensity = 1.5) => mat(color, { emissive: color, emissiveIntensity: intensity });

function mesh(geo, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  return m;
}

const protos = new Map();
function proto(key, build) {
  let p = protos.get(key);
  if (!p) {
    const mm = new MeshMerger();
    build(mm);
    p = mm.build();
    protos.set(key, p);
  }
  return p.clone();
}

// ---------- runner ----------

// Built facing -z (the running direction). Pivot at the feet.
export function buildCharacter(def) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  body.position.y = 0.85;
  root.add(body);
  const skin = mat(def.skin);
  const top = mat(def.top);
  const pants = mat(def.pants);
  const shoe = mat(def.shoes);
  const accent = mat(def.accent);
  const hair = mat(def.hair);
  const o = -0.85; // offset from body pivot to feet

  body.add(mesh(box(0.56, 0.62, 0.32), top, 0, 1.12 + o, 0));
  body.add(mesh(box(0.58, 0.08, 0.34), accent, 0, 0.84 + o, 0)); // belt / hem

  const head = new THREE.Group();
  head.position.set(0, 1.62 + o, 0);
  body.add(head);
  head.add(mesh(box(0.36, 0.36, 0.34), skin));
  const eye = mat('#18161f');
  head.add(mesh(box(0.06, 0.07, 0.02), eye, -0.08, 0.03, -0.175));
  head.add(mesh(box(0.06, 0.07, 0.02), eye, 0.08, 0.03, -0.175));
  head.add(mesh(box(0.38, 0.1, 0.36), hair, 0, 0.18, 0.01));
  head.add(mesh(box(0.38, 0.2, 0.06), hair, 0, 0.06, 0.17));
  if (def.hat === 'cap') {
    head.add(mesh(box(0.4, 0.1, 0.38), accent, 0, 0.23, 0));
    head.add(mesh(box(0.34, 0.04, 0.2), accent, 0, 0.19, -0.27));
  } else if (def.hat === 'beanie') {
    head.add(mesh(box(0.4, 0.16, 0.38), accent, 0, 0.23, 0));
    head.add(mesh(box(0.12, 0.08, 0.12), accent, 0, 0.35, 0));
  } else if (def.hat === 'headphones') {
    head.add(mesh(box(0.07, 0.18, 0.15), accent, -0.21, 0.01, 0));
    head.add(mesh(box(0.07, 0.18, 0.15), accent, 0.21, 0.01, 0));
    head.add(mesh(box(0.48, 0.05, 0.07), accent, 0, 0.25, 0));
  } else if (def.hat === 'bandana') {
    head.add(mesh(box(0.39, 0.08, 0.37), accent, 0, 0.12, 0));
    head.add(mesh(box(0.07, 0.16, 0.04), accent, 0.07, 0.04, 0.2));
  }
  if (def.bag) body.add(mesh(box(0.42, 0.46, 0.2), accent, 0, 1.12 + o, 0.26));

  const limb = (side, isArm) => {
    const g = new THREE.Group();
    if (isArm) {
      g.position.set(side * 0.36, 1.38 + o, 0);
      g.add(mesh(box(0.15, 0.56, 0.16), top, 0, -0.26, 0));
      g.add(mesh(box(0.13, 0.12, 0.13), skin, 0, -0.6, 0));
    } else {
      g.position.set(side * 0.14, 0.82 + o, 0);
      g.add(mesh(box(0.2, 0.7, 0.22), pants, 0, -0.35, 0));
      g.add(mesh(box(0.22, 0.12, 0.32), shoe, 0, -0.74, -0.04));
    }
    body.add(g);
    return g;
  };
  const armL = limb(-1, true);
  const armR = limb(1, true);
  const legL = limb(-1, false);
  const legR = limb(1, false);

  // Spring shoe coils, shown while the power-up is active.
  const springs = [];
  const coil = mat('#d9e2ea', { metalness: 0.7, roughness: 0.3 });
  for (const leg of [legL, legR]) {
    const s = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const t = new THREE.Mesh(torus(0.09, 0.025, 6, 12), coil);
      t.rotation.x = Math.PI / 2;
      t.position.y = -0.84 - i * 0.06;
      s.add(t);
    }
    s.add(mesh(box(0.24, 0.04, 0.3), glow('#3ccf91', 1), 0, -1.0, -0.04));
    s.visible = false;
    leg.add(s);
    springs.push(s);
  }

  return { root, body, head, armL, armR, legL, legR, springs };
}

export function buildScooter(def) {
  const g = new THREE.Group();
  const deck = def.glow ? glow(def.deck, 0.8) : mat(def.deck, { roughness: 0.4 });
  const trim = def.glow ? glow(def.trim, 2.2) : mat(def.trim);
  const dark = mat('#1a1a22');
  g.add(mesh(box(0.42, 0.08, 1.25), deck, 0, 0.18, 0));
  g.add(mesh(box(0.44, 0.03, 1.27), trim, 0, 0.13, 0));
  for (const z of [-0.55, 0.55]) {
    const w = mesh(cyl(0.12, 0.12, 0.1, 14), dark, 0, 0.12, z);
    w.rotation.z = Math.PI / 2;
    g.add(w);
  }
  const stem = mesh(box(0.06, 1.0, 0.06), trim, 0, 0.68, -0.56);
  stem.rotation.x = 0.12;
  g.add(stem);
  g.add(mesh(box(0.62, 0.06, 0.06), dark, 0, 1.17, -0.62));
  return g;
}

export function buildSkyLantern() {
  const g = new THREE.Group();
  const paper = glow('#ff9a3c', 1.8);
  g.add(mesh(cyl(0.62, 0.48, 1.1, 18), paper, 0, 0, 0));
  g.add(mesh(cyl(0.5, 0.5, 0.06, 18), mat('#7a1f12'), 0, -0.56, 0));
  g.add(mesh(cyl(0.64, 0.64, 0.05, 18), mat('#7a1f12'), 0, 0.56, 0));
  const flame = mesh(sph(0.14, 10, 8), glow('#fff2b0', 3), 0, -0.45, 0);
  g.add(flame);
  const string = mat('#d8c7a2');
  for (const x of [-0.3, 0.3]) {
    const s = mesh(box(0.02, 1.2, 0.02), string, x * 0.9, -1.15, 0);
    s.rotation.z = x * 0.35;
    g.add(s);
  }
  return g;
}

// ---------- patrol drone ----------

export function buildDrone() {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const shell = mat('#2b2f45', { metalness: 0.6, roughness: 0.35 });
  body.add(mesh(cyl(0.55, 0.65, 0.34, 18), shell));
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat('#3d4566', { metalness: 0.5, roughness: 0.3 }));
  dome.position.y = 0.16;
  body.add(dome);
  const eyeMat = new THREE.MeshStandardMaterial({ color: '#ffcf3a', emissive: '#ffcf3a', emissiveIntensity: 2.5 });
  body.add(mesh(sph(0.16, 14, 10), eyeMat, 0, -0.04, -0.6));
  const rotors = [];
  const rotorMat = new THREE.MeshStandardMaterial({ color: '#9aa4c7', transparent: true, opacity: 0.45, depthWrite: false });
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    const arm = mesh(box(1.3, 0.07, 0.12), shell, Math.cos(a) * 0.65, 0.05, Math.sin(a) * 0.65);
    arm.rotation.y = -a;
    body.add(arm);
    const r = new THREE.Group();
    r.position.set(Math.cos(a) * 1.2, 0.16, Math.sin(a) * 1.2);
    r.add(mesh(cyl(0.4, 0.4, 0.02, 18), rotorMat));
    r.add(mesh(box(0.8, 0.03, 0.06), shell));
    body.add(r);
    rotors.push(r);
  }
  const red = new THREE.MeshStandardMaterial({ color: '#ff3040', emissive: '#ff3040', emissiveIntensity: 2.5 });
  const blue = new THREE.MeshStandardMaterial({ color: '#3a7bff', emissive: '#3a7bff', emissiveIntensity: 2.5 });
  body.add(mesh(sph(0.1, 10, 8), red, -0.42, -0.14, 0.2));
  body.add(mesh(sph(0.1, 10, 8), blue, 0.42, -0.14, 0.2));
  const beam = new THREE.Mesh(
    new THREE.ConeGeometry(1.1, 3.2, 20, 1, true),
    new THREE.MeshBasicMaterial({ color: '#fff1a8', transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }),
  );
  beam.position.set(0, -1.7, -0.3);
  beam.visible = false;
  body.add(beam);
  return { root, body, rotors, red, blue, eyeMat, beam };
}

// ---------- obstacles ----------

const VAN_STYLES = [
  { body: '#d9483b', band: '#f5c13a', name: 'Night Noodle Co.' },
  { body: '#2f8fd8', band: '#e9eef5', name: 'Tea Leaf Delivery' },
  { body: '#e9a52a', band: '#7a2a12', name: 'Mango Express' },
  { body: '#3aa66a', band: '#f2f2f2', name: 'Bamboo Freight' },
  { body: '#8c5bd6', band: '#ffd166', name: 'Lucky Bao Movers' },
];
export const VAN_STYLE_COUNT = VAN_STYLES.length;

export function vanModel(style, oncoming) {
  return proto(`van${style}${oncoming}`, (mm) => {
    const st = VAN_STYLES[style];
    const { L, W, H } = VAN;
    const bodyM = mat(st.body, { roughness: 0.45, metalness: 0.15 });
    const dark = mat('#1b1d29');
    const tire = mat('#121216');
    const roof = mat('#e6e4ee', { roughness: 0.6 });
    const decal = namedMat(`decal${style}`, () => new THREE.MeshStandardMaterial({ map: TX.decalTex(st.body, st.name, st.band), roughness: 0.45 }));
    mm.add(UNIT, bodyM, 0, 0.45 + (H - 0.45) / 2, 0, 0, 0, 0, W, H - 0.45, L);
    mm.add(UNIT, roof, 0, H - 0.02, 0, 0, 0, 0, W - 0.1, 0.06, L - 0.3);
    mm.add(UNIT, dark, 0, 0.36, 0, 0, 0, 0, W - 0.1, 0.25, L - 0.2);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) mm.add(cyl(0.42, 0.42, 0.32, 14), tire, sx * (W / 2 - 0.14), 0.42, sz * (L / 2 - 1.5), 0, 0, Math.PI / 2);
      mm.add(plane(L * 0.78, 1.0), decal, sx * (W / 2 + 0.012), 1.55, 0, 0, (sx * Math.PI) / 2, 0);
    }
    mm.add(UNIT, dark, 0, 0.55, L / 2 + 0.06, 0, 0, 0, W + 0.06, 0.26, 0.16);
    mm.add(UNIT, dark, 0, 0.55, -L / 2 - 0.06, 0, 0, 0, W + 0.06, 0.26, 0.16);
    if (oncoming) {
      const glass = mat('#9fc7ff', { emissive: '#35507d', emissiveIntensity: 0.8, roughness: 0.15, metalness: 0.3 });
      mm.add(plane(W - 0.3, 0.85), glass, 0, 1.92, L / 2 + 0.012);
      for (const sx of [-1, 1]) mm.add(UNIT, glow('#fff3c8', 3), sx * 0.68, 0.95, L / 2 + 0.03, 0, 0, 0, 0.42, 0.22, 0.05);
      mm.add(UNIT, dark, 0, 0.95, L / 2 + 0.02, 0, 0, 0, 0.7, 0.3, 0.04);
    } else {
      mm.add(UNIT, dark, 0, 1.45, L / 2 + 0.01, 0, 0, 0, 0.05, H - 0.75, 0.02);
      for (const sx of [-1, 1]) {
        mm.add(UNIT, glow('#ff3b3b', 2), sx * (W / 2 - 0.2), 1.2, L / 2 + 0.03, 0, 0, 0, 0.18, 0.42, 0.05);
        mm.add(UNIT, mat('#c9c9d2', { metalness: 0.6 }), sx * 0.2, 1.5, L / 2 + 0.03, 0, 0, 0, 0.18, 0.05, 0.05);
      }
      mm.add(UNIT, mat('#f2f2f2'), 0, 0.82, L / 2 + 0.03, 0, 0, 0, 0.5, 0.18, 0.04);
    }
  });
}

export function rampModel() {
  return proto('ramp', (mm) => {
    const H = VAN.H;
    const hyp = Math.hypot(RAMP_L, H);
    const ang = Math.atan2(H, RAMP_L);
    const wood = namedMat('ramp', () => new THREE.MeshStandardMaterial({ map: TX.woodTex(), roughness: 0.8 }));
    mm.add(UNIT, wood, 0, H / 2, 0, ang, 0, 0, 2.0, 0.14, hyp);
    const post = mat('#3b2c22');
    for (const sx of [-0.85, 0.85]) {
      mm.add(UNIT, post, sx, H * 0.36, -RAMP_L * 0.22, 0, 0, 0, 0.12, H * 0.72, 0.12);
      mm.add(UNIT, post, sx, H * 0.15, RAMP_L * 0.18, 0, 0, 0, 0.12, H * 0.3, 0.12);
    }
  });
}

export function lowBarrierModel() {
  return proto('low', (mm) => {
    const stripes = namedMat('hazard', () => new THREE.MeshStandardMaterial({ map: TX.hazardTex(), roughness: 0.6 }));
    const post = mat('#2b2633');
    for (const sx of [-0.95, 0.95]) {
      mm.add(UNIT, post, sx, 0.5, 0, 0, 0, 0, 0.12, 1.0, 0.14);
      mm.add(UNIT, post, sx, 0.03, 0, 0, 0, 0, 0.5, 0.06, 0.5);
      mm.add(UNIT, glow('#ffb02e', 2.5), sx, 1.06, 0, 0, 0, 0, 0.14, 0.12, 0.14);
    }
    mm.add(UNIT, stripes, 0, 0.86, 0, 0, 0, 0, 2.1, 0.24, 0.1);
    mm.add(UNIT, stripes, 0, 0.5, 0, 0, 0, 0, 2.1, 0.2, 0.1);
  });
}

const BANNERS = ['Mind Your Head', 'Night Market', 'Lantern Week', 'Hot Noodles'];
export const BANNER_COUNT = BANNERS.length;

export function highBarrierModel(v) {
  return proto(`high${v}`, (mm) => {
    const banner = namedMat(`banner${v}`, () => new THREE.MeshStandardMaterial({ map: TX.bannerTex(BANNERS[v]), roughness: 0.7 }));
    const pole = mat('#3a2a22');
    for (const sx of [-1.22, 1.22]) {
      mm.add(UNIT, pole, sx, 1.7, 0, 0, 0, 0, 0.14, 3.4, 0.14);
      mm.add(sph(0.2, 12, 10), glow('#ff5a3d', 2), sx, 3.55, 0, 0, 0, 0, 1, 1.2, 1);
    }
    mm.add(UNIT, pole, 0, 3.32, 0, 0, 0, 0, 2.6, 0.14, 0.16);
    mm.add(UNIT, banner, 0, 1.98, 0, 0, 0, 0, 2.3, 1.06, 0.1);
    mm.add(UNIT, mat('#f5c13a'), 0, 2.56, 0, 0, 0, 0, 2.34, 0.08, 0.12);
    for (const sx of [-0.8, 0, 0.8]) mm.add(UNIT, mat('#d8c7a2'), sx, 2.92, 0, 0, 0, 0, 0.03, 0.66, 0.03);
  });
}

export function cartModel() {
  return proto('cart', (mm) => {
    const body = mat('#b8392e', { roughness: 0.55 });
    const trim = mat('#f5c13a');
    const top = mat('#7a5638');
    const dark = mat('#1b1b22');
    const sign = namedMat('cartSign', () => new THREE.MeshBasicMaterial({ map: TX.signTex('Noodles', '#ffcf5a') }));
    mm.add(UNIT, body, 0, 0.75, 0, 0, 0, 0, 1.8, 0.9, 2.2);
    mm.add(UNIT, top, 0, 1.17, 0, 0, 0, 0, 1.9, 0.06, 2.3);
    mm.add(UNIT, trim, 0, 0.34, 0, 0, 0, 0, 1.84, 0.08, 2.24);
    for (const sx of [-1, 1]) {
      for (const sz of [-0.7, 0.7]) mm.add(cyl(0.22, 0.22, 0.1, 12), dark, sx * 0.92, 0.22, sz, 0, 0, Math.PI / 2);
    }
    mm.add(plane(1.5, 0.47), sign, 0, 0.78, 1.111);
    // flat steamer baskets on the counter
    for (const x of [-0.5, 0.0, 0.5]) mm.add(cyl(0.2, 0.2, 0.05, 12), mat('#d9b27a'), x, 1.22, -0.4);
  });
}

// ---------- collectables ----------

export function coinModel() {
  return proto('coin', (mm) => {
    const gold = mat('#ffc83d', { emissive: '#c98a00', emissiveIntensity: 0.6, metalness: 0.5, roughness: 0.35 });
    mm.add(cyl(0.36, 0.36, 0.08, 20), gold, 0, 0, 0, Math.PI / 2, 0, 0);
    mm.add(box(0.15, 0.15, 0.1), mat('#7a4f00', { emissive: '#3a2600', emissiveIntensity: 0.6 }), 0, 0, 0);
  });
}

const PICKUP_COLORS = {
  magnet: '#e5484d', lantern: '#f5a524', shoes: '#3ccf91', doubler: '#8b7bff', box: '#2ab3a6', charm: '#3ccf91', letter: '#ffd166',
};

export function buildPickup(type, letter = '') {
  const root = new THREE.Group();
  const inner = new THREE.Group();
  root.add(inner);
  const c = PICKUP_COLORS[type];
  root.add(new THREE.Mesh(torus(0.62, 0.045, 8, 32), glow(c, 2)));
  switch (type) {
    case 'magnet': {
      const red = mat('#e5484d', { emissive: '#7a1010', emissiveIntensity: 0.7 });
      const u = new THREE.Mesh(torus(0.24, 0.09, 8, 16, Math.PI), red);
      u.rotation.z = Math.PI;
      inner.add(u);
      for (const sx of [-0.24, 0.24]) {
        inner.add(mesh(box(0.18, 0.2, 0.18), red, sx, 0.1, 0));
        inner.add(mesh(box(0.18, 0.1, 0.18), mat('#e6eaf0', { metalness: 0.6 }), sx, 0.25, 0));
      }
      break;
    }
    case 'lantern':
      inner.add(mesh(cyl(0.24, 0.22, 0.44, 14), glow('#ff8a3d', 1.8)));
      inner.add(mesh(cyl(0.17, 0.2, 0.06, 14), mat('#7a1f12'), 0, 0.25, 0));
      inner.add(mesh(cyl(0.2, 0.17, 0.06, 14), mat('#7a1f12'), 0, -0.25, 0));
      inner.add(mesh(box(0.04, 0.16, 0.04), mat('#f5c13a'), 0, -0.36, 0));
      break;
    case 'shoes': {
      inner.add(mesh(box(0.28, 0.16, 0.46), mat('#3ccf91', { emissive: '#0f5a3a', emissiveIntensity: 0.6 }), 0, 0.12, 0));
      inner.add(mesh(box(0.3, 0.05, 0.48), mat('#f2f2f2'), 0, 0.02, 0));
      const coil = mat('#d9e2ea', { metalness: 0.7, roughness: 0.3 });
      for (let i = 0; i < 3; i++) {
        const t = mesh(torus(0.1, 0.03, 6, 12), coil, 0, -0.06 - i * 0.08, 0);
        t.rotation.x = Math.PI / 2;
        inner.add(t);
      }
      break;
    }
    case 'doubler': {
      const m = namedMat('pk2x', () => new THREE.MeshBasicMaterial({ map: TX.labelTex('2x', '#6a58f0', '#ffffff') }));
      inner.add(mesh(box(0.66, 0.66, 0.06), m));
      break;
    }
    case 'box': {
      const m = namedMat('pkbox', () => new THREE.MeshStandardMaterial({ map: TX.labelTex('?', '#1f8f85', '#ffffff'), emissive: '#ffffff', emissiveMap: TX.labelTex('?', '#1f8f85', '#ffffff'), emissiveIntensity: 0.35 }));
      inner.add(mesh(box(0.56, 0.56, 0.56), m));
      break;
    }
    case 'charm': {
      inner.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.34), mat('#3ccf91', { emissive: '#1fa36c', emissiveIntensity: 1.4, roughness: 0.2, metalness: 0.2 })));
      const ring = new THREE.Mesh(torus(0.22, 0.03, 6, 20), mat('#f5c13a', { metalness: 0.7, roughness: 0.3 }));
      ring.rotation.x = Math.PI / 2;
      inner.add(ring);
      break;
    }
    case 'letter': {
      const m = namedMat(`pkletter${letter}`, () => new THREE.MeshBasicMaterial({ map: TX.labelTex(letter, '#c98a00', '#ffffff') }));
      inner.add(mesh(box(0.66, 0.66, 0.06), m));
      break;
    }
    default:
      break;
  }
  return { root, inner };
}
