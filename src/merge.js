import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const _m = new THREE.Matrix4();
const _p = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _s = new THREE.Vector3();

// Collects transformed geometry per material and merges it into one mesh per material.
// Cuts draw calls for static scenery and obstacle prototypes.
export class MeshMerger {
  constructor() {
    this.buckets = new Map();
  }

  add(geometry, material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
    _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz));
    const g = geometry.clone();
    g.applyMatrix4(_m);
    let bucket = this.buckets.get(material);
    if (!bucket) {
      bucket = [];
      this.buckets.set(material, bucket);
    }
    bucket.push(g);
  }

  build() {
    const group = new THREE.Group();
    for (const [material, geos] of this.buckets) {
      const merged = mergeGeometries(geos, false);
      for (const g of geos) g.dispose();
      group.add(new THREE.Mesh(merged, material));
    }
    this.buckets.clear();
    return group;
  }
}

export function disposeMerged(group) {
  group.traverse((o) => {
    if (o.isMesh) o.geometry.dispose();
  });
}
