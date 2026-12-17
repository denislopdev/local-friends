/** Records a short (~2 min) walkthrough video: node scripts/demo-video.mjs  -> e2e-results/demo.webm */
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';

const BASE = process.env.BASE_URL || 'http://127.0.0.1:4173/';
const CHROME = process.env.CHROME_PATH || '/usr/local/bin/google-chrome';
const Q = process.env.QUALITY || 'medium';
const OUT = path.resolve('e2e-results');
const tmp = path.join(OUT, 'demo-tmp');
fs.mkdirSync(tmp, { recursive: true });

const CURSOR = `(() => { const mk = () => { const d = document.createElement('div');
 d.style.cssText='position:fixed;left:0;top:0;width:24px;height:24px;margin:-12px 0 0 -12px;border-radius:50%;background:rgba(255,40,40,.55);border:2px solid #fff;z-index:2147483647;pointer-events:none';
 document.documentElement.appendChild(d);
 addEventListener('mousemove',(e)=>{d.style.transform='translate('+e.clientX+'px,'+e.clientY+'px)'},true);
 addEventListener('pointerdown',()=>{d.style.background='rgba(255,220,0,.95)'},true);
 addEventListener('pointerup',()=>{d.style.background='rgba(255,40,40,.55)'},true); };
 if (document.documentElement) mk(); else addEventListener('DOMContentLoaded', mk); })();`;

const W = 1280, H = 720;
const b = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const ctx = await b.newContext({ viewport: { width: W, height: H }, recordVideo: { dir: tmp, size: { width: W, height: H } } });
await ctx.addInitScript(CURSOR);
const p = await ctx.newPage();
await p.goto(`${BASE}?quality=${Q}&debug`);
await p.waitForFunction(() => window.__casi?.store.getState().ready, null, { timeout: 90000 });
await p.evaluate(() => { window.__casi.siteConfig.game.breakdownFrequency = 'off'; });
const btn = async (name) => { const x = p.getByRole('button', { name, exact: true }).first(); await x.hover(); await p.waitForTimeout(350); await x.click(); };
const wait = (ms) => p.waitForTimeout(ms);

await wait(4000);
await btn('Walls off'); await wait(2500);
await btn('Walls full'); await wait(2500);
await btn('Walls half'); await wait(1500);
await btn('Rotate right'); await wait(1500);
await btn('Rotate right'); await wait(1500);
await btn('Reset camera'); await wait(1500);
await btn('Switch day / night'); await wait(9000);
await btn('Switch day / night'); await wait(9000);

await p.evaluate(() => window.__casi.actions.select('washer', true));
await wait(2500);
await p.getByRole('button', { name: /Break It!/ }).last().hover(); await wait(400);
await p.getByRole('button', { name: /Break It!/ }).last().click(); await wait(4500);
await p.evaluate(() => { window.__casi.actions.breakAppliance('dishwasher'); window.__casi.actions.select('dishwasher', true); }); await wait(4500);
await p.evaluate(() => { window.__casi.actions.breakAppliance('freezer'); window.__casi.actions.select('freezer', true); }); await wait(4500);
await p.evaluate(() => { window.__casi.actions.select(null, false); window.__casi.camera.reset(); }); await wait(1500);
await btn('Call technician');
for (let i = 0; i < 400; i++) {
  await p.evaluate(() => window.__casi.ff(0.35));
  await wait(60);
  const s = await p.evaluate(() => window.__casi.store.getState().tech.phase);
  if (i > 30 && s === 'idle') break;
}
await wait(2500);
await p.getByTestId('offer-banner').getByRole('button', { name: 'Book a Real Technician' }).hover(); await wait(500);
await p.getByTestId('offer-banner').getByRole('button', { name: 'Book a Real Technician' }).click(); await wait(2500);
await p.keyboard.press('Escape');
await btn('Disaster Mode'); await p.evaluate(() => window.__casi.ff(1)); await wait(5000);
await btn('Call technician');
for (let i = 0; i < 700; i++) {
  await p.evaluate(() => window.__casi.ff(0.35));
  await wait(50);
  const s = await p.evaluate(() => window.__casi.store.getState().tech.phase);
  if (i > 30 && s === 'idle') break;
}
await p.evaluate(() => { window.__casi.store.getState().set({ offer: false }); });
await p.evaluate(() => { window.__casi.actions.breakAppliance('oven'); });
await wait(2500);
await btn('Share'); await p.getByTestId('share-card').waitFor(); await wait(4000);
await p.keyboard.press('Escape'); await wait(500);
await p.getByRole('button', { name: 'Statistics' }).click(); await wait(3500);
await p.keyboard.press('Escape'); await wait(1000);
const vp = await p.video().path();
await ctx.close(); await b.close();
fs.copyFileSync(vp, path.join(OUT, 'demo.webm'));
fs.rmSync(tmp, { recursive: true, force: true });
console.log('saved', path.join(OUT, 'demo.webm'));
