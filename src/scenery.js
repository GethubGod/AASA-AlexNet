import * as THREE from 'three';
import { MeshMerger, disposeMerged } from './merge.js';
import { UNIT, sph, cyl, plane, mat, glow, namedMat } from './models.js';
import * as TX from './textures.js';
import { rand, randInt, pick } from './util.js';

const CHUNK = 40;
const ROAD_LEN = 420;
const ROAD_BACK = 100; // how far the road extends behind the runner (the menu camera looks back)

const SIGN_WORDS = ['Noodles', 'Dumplings', 'Bubble Tea', 'Skewers', 'Bao', 'Fresh Fruit', 'Hot Soup', 'Grill', 'Sweets', 'Tea House', 'Rice Bowls', 'Night Market'];
const SIGN_COLORS = ['#ff5ab4', '#3cf2c1', '#ffcf5a', '#6ab8ff', '#ff7a45'];
const AWNINGS = ['#d9483b', '#2f8fd8', '#3aa66a', '#e9a52a', '#8c5bd6'];
const GOODS = ['#ffcf5a', '#ff7a45', '#7bd389', '#f2f2f2', '#e5484d', '#c9a2ff'];
const LANTERN_COLORS = ['#ff4d3d', '#ffae3d', '#ff6b9a'];

export class Scenery {
  constructor(scene) {
    this.scene = scene;
    this.chunks = [];
    this.nextS = -ROAD_BACK;

    const roadTex = TX.roadTex();
    roadTex.repeat.set(1, ROAD_LEN / 8);
    this.roadTex = roadTex;
    this.road = new THREE.Mesh(new THREE.PlaneGeometry(8.6, ROAD_LEN), new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.9 }));
    this.road.rotation.x = -Math.PI / 2;
    scene.add(this.road);

    const walkTex = TX.sidewalkTex();
    walkTex.repeat.set(6 / 4, ROAD_LEN / 4);
    this.walkTex = walkTex;
    const walkMat = new THREE.MeshStandardMaterial({ map: walkTex, roughness: 0.95 });
    this.walks = [-1, 1].map((side) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(6, ROAD_LEN), walkMat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(side * 7.3, 0.14, 0);
      scene.add(m);
      return m;
    });
    const curbMat = mat('#4a4458');
    this.curbs = [-1, 1].map((side) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, ROAD_LEN), curbMat);
      m.position.set(side * 4.37, 0.07, 0);
      scene.add(m);
      return m;
    });

    // Sky: stars and a moon that follow the camera.
    const starPos = [];
    for (let i = 0; i < 600; i++) {
      const th = Math.random() * Math.PI * 2;
      const ph = Math.random() * Math.PI * 0.42;
      const r = 320;
      starPos.push(r * Math.cos(th) * Math.sin(ph), r * Math.cos(ph), r * Math.sin(th) * Math.sin(ph));
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
    this.stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: '#dfe6ff', size: 1.6, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.85 }));
    scene.add(this.stars);
    this.moon = new THREE.Mesh(new THREE.CircleGeometry(11, 40), new THREE.MeshBasicMaterial({ color: '#f5ecd0', fog: false }));
    scene.add(this.moon);
    this.moonHalo = new THREE.Mesh(new THREE.CircleGeometry(17, 40), new THREE.MeshBasicMaterial({ color: '#f5ecd0', fog: false, transparent: true, opacity: 0.08, depthWrite: false }));
    scene.add(this.moonHalo);

    this.buildMats();
  }

  buildMats() {
    this.buildingMats = [0, 1, 2, 3, 4].map((v) => {
      const { map, emissiveMap } = TX.windowTex(v);
      return namedMat(`bld${v}`, () => new THREE.MeshStandardMaterial({ map, emissiveMap, emissive: '#ffffff', emissiveIntensity: 1.1, roughness: 0.9 }));
    });
    this.signMats = [];
    SIGN_WORDS.forEach((w, i) => {
      const color = SIGN_COLORS[i % SIGN_COLORS.length];
      this.signMats.push(namedMat(`sign${w}`, () => new THREE.MeshBasicMaterial({ map: TX.signTex(w, color) })));
    });
    this.awningMats = AWNINGS.map((c) => namedMat(`awn${c}`, () => new THREE.MeshStandardMaterial({ map: TX.stripeTex(c), roughness: 0.7, side: THREE.DoubleSide })));
  }

  reset(s) {
    for (const c of this.chunks) {
      this.scene.remove(c.group);
      disposeMerged(c.group);
    }
    this.chunks = [];
    this.nextS = Math.floor((s - ROAD_BACK) / CHUNK) * CHUNK;
    this.update(s, null);
  }

  update(s, camera) {
    while (this.nextS < s + 240) this.addChunk(this.nextS);
    while (this.chunks.length && this.chunks[0].end < s - ROAD_BACK - 10) {
      const c = this.chunks.shift();
      this.scene.remove(c.group);
      disposeMerged(c.group);
    }
    const startS = s - ROAD_BACK;
    const z = -(startS + ROAD_LEN / 2);
    this.road.position.z = z;
    for (const w of this.walks) w.position.z = z;
    for (const c of this.curbs) c.position.z = z;
    this.roadTex.offset.y = ((startS / 8) % 1 + 1) % 1;
    this.walkTex.offset.y = ((startS / 4) % 1 + 1) % 1;
    if (camera) {
      this.stars.position.set(camera.position.x, 0, camera.position.z);
      this.moon.position.set(camera.position.x + 70, 95, camera.position.z - 250);
      this.moonHalo.position.copy(this.moon.position);
      this.moonHalo.position.z -= 0.5;
    }
  }

  addChunk(a) {
    const mm = new MeshMerger();
    const wall = mat('#16131f');
    const wood = mat('#6b4a32');
    const post = mat('#2b2633');
    const wire = mat('#1c1a22');

    for (const side of [-1, 1]) {
      // Buildings along the back of the sidewalk.
      let cur = a;
      while (cur < a + CHUNK - 1) {
        const w = Math.min(rand(5, 9), a + CHUNK - cur);
        const h = rand(8, 22);
        const d = 7;
        const cz = -(cur + w / 2);
        const cx = side * (10.4 + d / 2);
        mm.add(UNIT, pick(this.buildingMats), cx, h / 2, cz, 0, 0, 0, d, h, w - 0.15);
        mm.add(UNIT, wall, cx, h + 0.15, cz, 0, 0, 0, d + 0.3, 0.3, w);
        if (Math.random() < 0.5) {
          mm.add(plane(3.2, 1.0), pick(this.signMats), side * 10.38, rand(4.3, 6.4), cz, 0, (-side * Math.PI) / 2, 0);
        }
        if (Math.random() < 0.3) {
          // vertical sign sticking out over the sidewalk
          const sm = pick(this.signMats);
          const vy = rand(5, 8);
          mm.add(plane(2.4, 0.75), sm, side * 9.6, vy, cz + 0.06, 0, 0, Math.PI / 2);
          mm.add(plane(2.4, 0.75), sm, side * 9.6, vy, cz - 0.06, 0, Math.PI, Math.PI / 2);
        }
        cur += w;
      }

      // Market stalls on the sidewalk.
      let st = a + rand(0.5, 3);
      while (st < a + CHUNK - 3) {
        const sz = -(st + 1.4);
        const awn = pick(this.awningMats);
        mm.add(UNIT, wood, side * 7.5, 0.55, sz, 0, 0, 0, 1.3, 0.9, 2.6);
        mm.add(UNIT, mat(pick(AWNINGS)), side * 6.84, 0.55, sz, 0, 0, 0, 0.04, 0.7, 2.5);
        mm.add(UNIT, awn, side * 7.2, 2.5, sz, 0, 0, side * 0.28, 2.2, 0.06, 3.0);
        for (const dz of [-1.35, 1.35]) {
          mm.add(UNIT, post, side * 6.3, 1.25, sz + dz, 0, 0, 0, 0.08, 2.5, 0.08);
          mm.add(UNIT, post, side * 8.1, 1.4, sz + dz, 0, 0, 0, 0.08, 2.8, 0.08);
        }
        const lc = pick(LANTERN_COLORS);
        mm.add(sph(0.22, 12, 10), glow(lc, 2.2), side * 6.35, 1.95, sz, 0, 0, 0, 1, 1.25, 1);
        for (let k = 0; k < 3; k++) {
          const gs = rand(0.22, 0.38);
          mm.add(UNIT, mat(pick(GOODS)), side * rand(7.1, 7.9), 1.0 + gs / 2, sz + (k - 1) * 0.75, 0, rand(0, 1), 0, gs, gs, gs);
        }
        if (Math.random() < 0.35) {
          mm.add(UNIT, mat('#7a5a3a'), side * 9.3, 0.4, sz - 1.9, 0, rand(0, 1), 0, 0.8, 0.8, 0.8);
          mm.add(UNIT, mat('#8a6a48'), side * 9.3, 1.1, sz - 1.9, 0, rand(0, 1), 0, 0.6, 0.6, 0.6);
        }
        st += rand(3.8, 6.2);
      }
    }

    // Strings of paper lanterns across the street.
    for (const off of [10, 30]) {
      const z = -(a + off);
      const half = 9.6;
      const sag = rand(0.8, 1.3);
      const y0 = 7.3;
      const yAt = (x) => y0 - sag * (1 - (x / half) ** 2);
      const segs = 12;
      for (let i = 0; i < segs; i++) {
        const x1 = -half + (2 * half * i) / segs;
        const x2 = -half + (2 * half * (i + 1)) / segs;
        const y1 = yAt(x1);
        const y2 = yAt(x2);
        const len = Math.hypot(x2 - x1, y2 - y1);
        mm.add(UNIT, wire, (x1 + x2) / 2, (y1 + y2) / 2, z, 0, 0, Math.atan2(y2 - y1, x2 - x1), len, 0.035, 0.035);
      }
      for (let i = 1; i < 10; i++) {
        const x = -half + (2 * half * i) / 10;
        const y = yAt(x) - 0.38;
        mm.add(sph(0.27, 12, 10), glow(LANTERN_COLORS[(i + randInt(0, 2)) % 3], 2.2), x, y, z, 0, 0, 0, 1, 1.25, 1);
        mm.add(cyl(0.12, 0.12, 0.08, 10), wall, x, y + 0.34, z);
      }
      for (const sx of [-1, 1]) mm.add(UNIT, post, sx * 9.8, 3.8, z, 0, 0, 0, 0.16, 7.6, 0.16);
    }

    const group = mm.build();
    this.scene.add(group);
    this.chunks.push({ start: a, end: a + CHUNK, group });
    this.nextS = a + CHUNK;
  }
}
