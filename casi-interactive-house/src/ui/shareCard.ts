import { siteConfig } from '../config/site.config';
import { APPLIANCE_BY_ID, APPLIANCE_IDS, GENERIC_CAPTIONS } from '../core/appliances';
import { getGame, isBroken } from '../core/store';
import { drawLogo } from '../assets/logoCanvas';
import { snapshotBridge } from '../scene/snapshot';

export function pickCaption(): string {
  const g = getGame();
  const broken = APPLIANCE_IDS.filter((id) => isBroken(g.appl[id].state));
  if (g.disaster || broken.length >= 4) return 'My House Is Falling Apart!';
  if (g.selected && isBroken(g.appl[g.selected].state)) return APPLIANCE_BY_ID[g.selected].shareCaption;
  if (broken.length === 1) return APPLIANCE_BY_ID[broken[0]].shareCaption;
  if (broken.length > 1) return `${broken.length} Appliances Down - Send Help!`;
  return GENERIC_CAPTIONS[Math.floor(Math.random() * GENERIC_CAPTIONS.length)];
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxW && line) {
      lines.push(line);
      line = w;
    } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

/** Composes the 1200x630 share card from a fresh 3D snapshot. */
export function renderShareCard(caption: string): HTMLCanvasElement | null {
  const snap = snapshotBridge.capture();
  const W = 1200;
  const H = 630;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  const b = siteConfig.company.brand;
  ctx.fillStyle = b.dark;
  ctx.fillRect(0, 0, W, H);
  if (snap && snap.width > 0) {
    const r = Math.max(W / snap.width, H / snap.height);
    const w = snap.width * r;
    const h = snap.height * r;
    ctx.drawImage(snap, (W - w) / 2, (H - h) / 2, w, h);
  }
  const top = ctx.createLinearGradient(0, 0, 0, 230);
  top.addColorStop(0, 'rgba(10,28,33,0.92)');
  top.addColorStop(1, 'rgba(10,28,33,0)');
  ctx.fillStyle = top;
  ctx.fillRect(0, 0, W, 230);
  ctx.fillStyle = b.accent;
  ctx.font = '800 30px system-ui, "Segoe UI", Roboto, sans-serif';
  ctx.textBaseline = 'top';
  ctx.fillText('CASI INTERACTIVE HOUSE', 48, 36);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 66px system-ui, "Segoe UI", Roboto, sans-serif';
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = 12;
  const lines = wrap(ctx, caption, W - 96).slice(0, 2);
  lines.forEach((l, i) => ctx.fillText(l, 48, 78 + i * 74));
  ctx.shadowBlur = 0;
  const bot = ctx.createLinearGradient(0, H - 120, 0, H);
  bot.addColorStop(0, 'rgba(10,28,33,0)');
  bot.addColorStop(1, 'rgba(10,28,33,0.95)');
  ctx.fillStyle = bot;
  ctx.fillRect(0, H - 120, W, 120);
  ctx.fillStyle = 'rgba(255,248,238,0.96)';
  ctx.beginPath();
  ctx.roundRect(32, H - 96, 250, 72, 16);
  ctx.fill();
  drawLogo(ctx, 40, H - 92, 234, 64, false, false);
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 26px system-ui, "Segoe UI", Roboto, sans-serif';
  ctx.fillText(siteConfig.company.slogan, 306, H - 52);
  ctx.fillStyle = b.accent;
  ctx.font = '800 30px system-ui, "Segoe UI", Roboto, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(siteConfig.company.domain, W - 40, H - 34);
  ctx.textAlign = 'left';
  return c;
}
