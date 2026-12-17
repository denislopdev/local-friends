import { siteConfig } from '../config/site.config';

let customLogo: HTMLImageElement | null = null;
let customLoading = false;
export function preloadCustomLogo(): Promise<void> {
  const url = siteConfig.company.logoUrl;
  if (!url || customLogo || customLoading) return Promise.resolve();
  customLoading = true;
  return new Promise((res) => {
    const img = new Image();
    img.onload = () => {
      customLogo = img;
      res();
    };
    img.onerror = () => res();
    img.src = url;
  });
}

/** Draws the CASI logo. If the owner supplied logoUrl (and it loaded) that image is used. */
export function drawLogo(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, onDark: boolean, tagline = false) {
  const b = siteConfig.company.brand;
  if (customLogo) {
    const r = Math.min(w / customLogo.width, h / customLogo.height);
    ctx.drawImage(customLogo, x, y, customLogo.width * r, customLogo.height * r);
    return;
  }
  const s = Math.min(h, w / 2.6);
  const cy = y + h / 2 - (tagline ? s * 0.08 : 0);
  // house-shaped badge
  const bx = x + s * 0.05;
  const by = cy - s * 0.4;
  const bs = s * 0.8;
  ctx.save();
  ctx.fillStyle = b.primary;
  ctx.beginPath();
  ctx.roundRect(bx, by, bs, bs, bs * 0.2);
  ctx.fill();
  ctx.fillStyle = b.light;
  ctx.beginPath();
  ctx.moveTo(bx + bs * 0.12, by + bs * 0.5);
  ctx.lineTo(bx + bs * 0.5, by + bs * 0.16);
  ctx.lineTo(bx + bs * 0.88, by + bs * 0.5);
  ctx.lineTo(bx + bs * 0.8, by + bs * 0.5);
  ctx.lineTo(bx + bs * 0.8, by + bs * 0.84);
  ctx.lineTo(bx + bs * 0.2, by + bs * 0.84);
  ctx.lineTo(bx + bs * 0.2, by + bs * 0.5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = b.accent;
  ctx.beginPath();
  ctx.arc(bx + bs * 0.5, by + bs * 0.58, bs * 0.18, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = b.dark;
  ctx.beginPath();
  ctx.arc(bx + bs * 0.5, by + bs * 0.58, bs * 0.09, 0, Math.PI * 2);
  ctx.fill();
  // wordmark
  ctx.fillStyle = onDark ? b.light : b.dark;
  ctx.textBaseline = 'middle';
  ctx.font = `800 ${s * 0.52}px system-ui, "Segoe UI", Roboto, sans-serif`;
  ctx.fillText('CASI', bx + bs + s * 0.16, cy - (tagline ? 0 : 0) - s * 0.04);
  ctx.fillStyle = b.accent;
  ctx.font = `700 ${s * 0.2}px system-ui, "Segoe UI", Roboto, sans-serif`;
  ctx.fillText('APPLIANCES', bx + bs + s * 0.18, cy + s * 0.3);
  ctx.restore();
}

export function logoCanvas(w: number, h: number, o: { onDark: boolean; tagline: boolean }): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  drawLogo(ctx, w * 0.1, h * 0.1, w * 0.8, h * 0.8, o.onDark, o.tagline);
  return c;
}
