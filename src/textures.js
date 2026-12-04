import * as THREE from 'three';

export const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
const cache = new Map();

function make(key, w, h, draw, repeat = false) {
  if (cache.has(key)) return cache.get(key);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  cache.set(key, t);
  return t;
}

function speckle(g, w, h, n, alpha) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = `rgba(255,255,255,${Math.random() * alpha})`;
    g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
  }
}

// Road tile: 8.6 units wide, 8 units long.
export function roadTex() {
  return make('road', 256, 512, (g, w, h) => {
    g.fillStyle = '#272939';
    g.fillRect(0, 0, w, h);
    speckle(g, w, h, 2200, 0.06);
    const ppu = w / 8.6;
    const cx = w / 2;
    g.fillStyle = 'rgba(245, 196, 90, 0.8)';
    g.fillRect(cx - 4.05 * ppu, 0, 5, h);
    g.fillRect(cx + 4.05 * ppu - 5, 0, 5, h);
    g.fillStyle = 'rgba(232, 232, 244, 0.65)';
    for (const lx of [-1.3, 1.3]) g.fillRect(cx + lx * ppu - 3, 0, 6, h * 0.45);
  }, true);
}

// Sidewalk tile: 4 x 4 units.
export function sidewalkTex() {
  return make('walk', 256, 256, (g, w, h) => {
    g.fillStyle = '#231f2c';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 4; j++) {
        g.fillStyle = `hsl(262, 12%, ${24 + Math.random() * 6}%)`;
        g.fillRect(i * 64 + 2, j * 64 + 2, 60, 60);
      }
    }
    speckle(g, w, h, 500, 0.05);
  }, true);
}

const WALLS = ['#2c2542', '#3a2833', '#21304a', '#3b2d26', '#2a3a36'];
const LIT = ['#ffcf7a', '#ffe2a6', '#9fe6ff', '#ffb27a', '#ffd9e8'];

export function windowTex(v) {
  const key = `win${v}`;
  if (cache.has(key)) return cache.get(key);
  const cols = 4;
  const rows = 8;
  const lit = [];
  for (let i = 0; i < cols * rows; i++) lit.push(Math.random() < 0.45 ? LIT[(v + i) % LIT.length] : null);
  const wall = WALLS[v % WALLS.length];
  const draw = (emissive) => (g, w, h) => {
    g.fillStyle = emissive ? '#000' : wall;
    g.fillRect(0, 0, w, h);
    const cw = w / cols;
    const rh = h / rows;
    for (let c = 0; c < cols; c++) {
      for (let r = 0; r < rows; r++) {
        const l = lit[r * cols + c];
        const x = c * cw + cw * 0.22;
        const y = r * rh + rh * 0.2;
        if (!emissive) {
          g.fillStyle = '#15131f';
          g.fillRect(x - 2, y - 2, cw * 0.56 + 4, rh * 0.56 + 4);
        }
        if (l) {
          g.fillStyle = l;
          g.fillRect(x, y, cw * 0.56, rh * 0.56);
        } else if (!emissive) {
          g.fillStyle = '#1b1a2a';
          g.fillRect(x, y, cw * 0.56, rh * 0.56);
        }
      }
    }
  };
  const map = make(`${key}m`, 128, 256, draw(false));
  const emissiveMap = make(`${key}e`, 128, 256, draw(true));
  const out = { map, emissiveMap };
  cache.set(key, out);
  return out;
}

export function stripeTex(color) {
  return make(`stripe${color}`, 128, 32, (g, w, h) => {
    const n = 8;
    for (let i = 0; i < n; i++) {
      g.fillStyle = i % 2 ? '#f6ecd9' : color;
      g.fillRect((i * w) / n, 0, w / n + 1, h);
    }
  });
}

export function signTex(text, color) {
  return make(`sign${text}${color}`, 512, 160, (g, w, h) => {
    g.fillStyle = '#120f1f';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = color;
    g.lineWidth = 8;
    g.beginPath();
    g.roundRect(10, 10, w - 20, h - 20, 22);
    g.stroke();
    g.fillStyle = color;
    let size = 78;
    g.font = `700 ${size}px ${FONT}`;
    while (g.measureText(text).width > w - 70 && size > 30) {
      size -= 4;
      g.font = `700 ${size}px ${FONT}`;
    }
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, w / 2, h / 2 + 4);
  });
}

export function decalTex(bg, text, band) {
  return make(`decal${bg}${text}`, 512, 128, (g, w, h) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.fillStyle = band;
    g.fillRect(0, h * 0.72, w, h * 0.12);
    g.fillStyle = '#ffffff';
    g.font = `800 50px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, w / 2, h * 0.4);
  });
}

export function hazardTex() {
  return make('hazard', 256, 64, (g, w, h) => {
    g.fillStyle = '#f5b82e';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#1d1b22';
    for (let x = -h; x < w + h; x += 48) {
      g.beginPath();
      g.moveTo(x, h);
      g.lineTo(x + 24, h);
      g.lineTo(x + 24 + h, 0);
      g.lineTo(x + h, 0);
      g.closePath();
      g.fill();
    }
  });
}

export function bannerTex(text) {
  return make(`banner${text}`, 512, 224, (g, w, h) => {
    g.fillStyle = '#b8262f';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#f5c13a';
    g.lineWidth = 10;
    g.strokeRect(14, 14, w - 28, h - 28);
    g.fillStyle = '#ffe3a1';
    g.font = `800 64px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, w / 2, h / 2 + 4);
  });
}

export function labelTex(text, bg, fg) {
  return make(`label${text}${bg}`, 128, 128, (g, w, h) => {
    g.fillStyle = bg;
    g.beginPath();
    g.roundRect(4, 4, w - 8, h - 8, 22);
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.85)';
    g.lineWidth = 6;
    g.stroke();
    g.fillStyle = fg;
    g.font = `800 ${text.length > 1 ? 62 : 80}px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, w / 2, h / 2 + 5);
  });
}

export function woodTex() {
  return make('wood', 64, 256, (g, w, h) => {
    g.fillStyle = '#8a6240';
    g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 32) {
      g.fillStyle = '#6e4c31';
      g.fillRect(0, y, w, 3);
    }
    g.fillStyle = '#f5b82e';
    g.fillRect(0, 0, 6, h);
    g.fillRect(w - 6, 0, 6, h);
  });
}
