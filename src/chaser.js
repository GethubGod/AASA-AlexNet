import { buildDrone } from './models.js';

const FAR = 26; // hidden behind the camera
const CLOSE = 3.0;
const ALERT_TIME = 6;

// The patrol drone. It starts close, drops back, and closes in after a stumble.
// A second stumble while it is close means you are caught.
export class Chaser {
  constructor(scene) {
    this.d = buildDrone();
    scene.add(this.d.root);
    this.reset();
  }

  reset() {
    this.gap = 3.6;
    this.targetGap = 3.6;
    this.introT = 2.4;
    this.alertT = 0;
    this.catching = false;
    this.x = 0;
    this.y = 3;
    this.d.root.visible = false;
    this.d.beam.visible = false;
  }

  get close() {
    return this.alertT > 0;
  }

  // Returns true if this stumble gets you caught.
  stumble() {
    if (this.alertT > 0) return true;
    this.alertT = ALERT_TIME;
    return false;
  }

  catch() {
    this.catching = true;
  }

  retreat() {
    this.catching = false;
    this.alertT = 0;
    this.introT = 0;
    this.targetGap = FAR;
  }

  update(dt, player, s, time, show = true) {
    if (this.introT > 0) {
      this.introT -= dt;
      this.targetGap = this.introT > 0 ? 3.6 : FAR;
    } else if (this.alertT > 0) {
      this.alertT -= dt;
      this.targetGap = this.alertT > 0 ? CLOSE : FAR;
    }
    let ty = player.y + 2.7 + Math.sin(time * 3) * 0.15;
    if (this.catching) {
      this.targetGap = 0.6;
      ty = player.y + 2.6;
    }
    const k = Math.min(1, dt * (this.catching ? 4 : 2.4));
    this.gap += (this.targetGap - this.gap) * k;
    this.x += (player.x - this.x) * Math.min(1, dt * 4);
    this.y += (ty - this.y) * Math.min(1, dt * 4);

    const r = this.d.root;
    r.visible = show && this.gap < FAR - 2;
    r.position.set(this.x, this.y, -(s - this.gap) + player.knock);
    this.d.body.rotation.x = -0.18 + (this.targetGap < this.gap ? -0.15 : 0);
    this.d.body.rotation.z = (player.x - this.x) * -0.12;
    for (const rot of this.d.rotors) rot.rotation.y += dt * 40;
    const blink = Math.sin(time * 14) > 0;
    this.d.red.emissiveIntensity = blink ? 3 : 0.2;
    this.d.blue.emissiveIntensity = blink ? 0.2 : 3;
    this.d.beam.visible = this.catching || this.alertT > 0;
  }
}
