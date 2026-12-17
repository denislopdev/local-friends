import * as THREE from 'three';

/** Tiny procedural texture set (canvas generated, no external image files). */

const cache = new Map<string, THREE.CanvasTexture>();

function make(name: string, size: number, draw: (ctx: CanvasRenderingContext2D, s: number) => void): THREE.CanvasTexture {
  let t = cache.get(name);
  if (t) return t;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  draw(ctx, size);
  t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  cache.set(name, t);
  return t;
}

let seed = 7;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

function shade(hex: string, amt: number): string {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, ((n >> 16) & 255) + amt));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
  const b = Math.max(0, Math.min(255, (n & 255) + amt));
  return `rgb(${r},${g},${b})`;
}

export const tex = {
  wood(base: string, name = 'wood-' + base) {
    return make(name, 512, (ctx, s) => {
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, s, s);
      const rows = 8;
      const h = s / rows;
      for (let r = 0; r < rows; r++) {
        let x = -rnd() * 200;
        while (x < s) {
          const len = 160 + rnd() * 220;
          ctx.fillStyle = shade(base, Math.round((rnd() - 0.5) * 26));
          ctx.fillRect(x, r * h, len, h);
          ctx.fillStyle = 'rgba(0,0,0,0.25)';
          ctx.fillRect(x, r * h, 1.5, h);
          x += len;
        }
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.fillRect(0, r * h, s, 1.5);
        for (let k = 0; k < 6; k++) {
          ctx.strokeStyle = 'rgba(80,50,20,0.10)';
          ctx.beginPath();
          const y = r * h + rnd() * h;
          ctx.moveTo(rnd() * s, y);
          ctx.lineTo(rnd() * s, y);
          ctx.stroke();
        }
      }
    });
  },
  tile(a = '#eef1f2', b = '#d3dadd', name = 'tile') {
    return make(name + a + b, 256, (ctx, s) => {
      const n = 2;
      const t = s / n;
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++) {
          ctx.fillStyle = (i + j) % 2 ? b : a;
          ctx.fillRect(i * t, j * t, t, t);
        }
      ctx.strokeStyle = 'rgba(90,100,105,0.45)';
      ctx.lineWidth = 3;
      for (let i = 0; i <= n; i++) {
        ctx.beginPath();
        ctx.moveTo(i * t, 0);
        ctx.lineTo(i * t, s);
        ctx.moveTo(0, i * t);
        ctx.lineTo(s, i * t);
        ctx.stroke();
      }
    });
  },
  concrete() {
    return make('concrete', 256, (ctx, s) => {
      ctx.fillStyle = '#b9bec2';
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 1400; i++) {
        ctx.fillStyle = `rgba(${rnd() > 0.5 ? '255,255,255' : '60,60,60'},${rnd() * 0.08})`;
        ctx.fillRect(rnd() * s, rnd() * s, 2 + rnd() * 3, 2 + rnd() * 3);
      }
      ctx.strokeStyle = 'rgba(70,75,80,0.4)';
      ctx.lineWidth = 2;
      ctx.strokeRect(1, 1, s - 2, s - 2);
    });
  },
  siding(base: string) {
    return make('siding' + base, 256, (ctx, s) => {
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, s, s);
      const n = 8;
      const h = s / n;
      for (let i = 0; i < n; i++) {
        const g = ctx.createLinearGradient(0, i * h, 0, (i + 1) * h);
        g.addColorStop(0, 'rgba(255,255,255,0.18)');
        g.addColorStop(0.75, 'rgba(255,255,255,0)');
        g.addColorStop(1, 'rgba(0,0,0,0.28)');
        ctx.fillStyle = g;
        ctx.fillRect(0, i * h, s, h);
      }
    });
  },
  grass() {
    return make('grass', 512, (ctx, s) => {
      ctx.fillStyle = '#6fae52';
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 5000; i++) {
        const l = rnd();
        ctx.fillStyle = l > 0.5 ? 'rgba(150,215,95,0.28)' : 'rgba(40,110,50,0.22)';
        ctx.fillRect(rnd() * s, rnd() * s, 2, 3 + rnd() * 5);
      }
    });
  },
  asphalt() {
    return make('asphalt', 256, (ctx, s) => {
      ctx.fillStyle = '#4c5258';
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 1800; i++) {
        ctx.fillStyle = `rgba(${rnd() > 0.5 ? '255,255,255' : '0,0,0'},${rnd() * 0.07})`;
        ctx.fillRect(rnd() * s, rnd() * s, 2, 2);
      }
    });
  },
  pavers(base = '#c9b9a0') {
    return make('pavers' + base, 256, (ctx, s) => {
      ctx.fillStyle = '#8a7e6c';
      ctx.fillRect(0, 0, s, s);
      const n = 4;
      const t = s / n;
      for (let j = 0; j < n; j++)
        for (let i = 0; i < n; i++) {
          ctx.fillStyle = shade(base, Math.round((rnd() - 0.5) * 24));
          const off = j % 2 ? t / 2 : 0;
          ctx.fillRect(((i * t + off) % s) + 2, j * t + 2, t - 4, t - 4);
        }
    });
  },
  deck() {
    return make('deck', 512, (ctx, s) => {
      ctx.fillStyle = '#b98d62';
      ctx.fillRect(0, 0, s, s);
      const n = 10;
      const h = s / n;
      for (let i = 0; i < n; i++) {
        ctx.fillStyle = shade('#b98d62', Math.round((rnd() - 0.5) * 30));
        ctx.fillRect(0, i * h, s, h - 2);
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.fillRect(0, i * h + h - 2, s, 2);
      }
    });
  },
};

/** A plane geometry whose UVs repeat every `tile` metres (world-scaled). */
export function floorGeo(w: number, d: number, tile: number): THREE.PlaneGeometry {
  const g = new THREE.PlaneGeometry(w, d);
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / tile, (uv.getY(i) * d) / tile);
  return g;
}

export function disposeTextures() {
  cache.forEach((t) => t.dispose());
  cache.clear();
}
