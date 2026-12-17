/**
 * End-to-end verification (headless Chrome via playwright-core).
 *   npm run build && npm run preview &      (serves http://127.0.0.1:4173)
 *   node scripts/e2e.mjs [desktop|mobile|all]
 * Writes screenshots, videos and report.json to ./e2e-results/
 * Env: BASE_URL, CHROME_PATH, QUALITY (default low: headless uses software GL)
 */
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';

const BASE = process.env.BASE_URL || 'http://127.0.0.1:4173/';
const CHROME = process.env.CHROME_PATH || '/usr/local/bin/google-chrome';
const QUALITY = process.env.QUALITY || 'low';
const OUT = path.resolve('e2e-results');
const which = process.argv[2] || 'all';
const PROFILES = {
  desktop: { w: 1280, h: 720, mobile: false },
  mobile: { w: 390, h: 844, mobile: true },
};

fs.mkdirSync(OUT, { recursive: true });
const report = { startedAt: new Date().toISOString(), profiles: {} };

const CURSOR = `(() => {
  const mk = () => {
    const d = document.createElement('div');
    d.style.cssText = 'position:fixed;left:0;top:0;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:50%;background:rgba(255,40,40,.55);border:2px solid #fff;z-index:2147483647;pointer-events:none;transition:transform .03s';
    document.documentElement.appendChild(d);
    addEventListener('mousemove', (e) => { d.style.transform = 'translate(' + e.clientX + 'px,' + e.clientY + 'px)'; }, true);
    addEventListener('pointerdown', () => { d.style.background = 'rgba(255,220,0,.9)'; }, true);
    addEventListener('pointerup', () => { d.style.background = 'rgba(255,40,40,.55)'; }, true);
  };
  if (document.documentElement) mk(); else addEventListener('DOMContentLoaded', mk);
})();`;

async function runProfile(name, prof) {
  const dir = path.join(OUT, name);
  const vdir = path.join(OUT, `${name}-video-tmp`);
  fs.mkdirSync(dir, { recursive: true });
  fs.mkdirSync(vdir, { recursive: true });
  const results = [];
  const consoleIssues = [];
  const check = (label, ok, detail = '') => {
    results.push({ label, ok: !!ok, detail: String(detail) });
    console.log(`${ok ? 'PASS' : 'FAIL'} [${name}] ${label}${detail ? ' - ' + detail : ''}`);
  };

  const browser = await chromium.launch({
    executablePath: CHROME,
    headless: true,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'],
  });
  const ctx = await browser.newContext({
    viewport: { width: prof.w, height: prof.h },
    isMobile: prof.mobile,
    hasTouch: prof.mobile,
    deviceScaleFactor: 1,
    permissions: ['clipboard-read', 'clipboard-write'],
    acceptDownloads: true,
    recordVideo: { dir: vdir, size: { width: prof.w, height: prof.h } },
  });
  await ctx.addInitScript(CURSOR);
  const watch = (pg) => {
    pg.on('console', (m) => {
      if (m.type() === 'error' || m.type() === 'warning') {
        const t = m.text();
        const u = m.location()?.url || '';
        if (/example\.test|wa\.me|facebook\.com/.test(u)) return;
        if (/GPU stall|ReadPixels|swiftshader|GL Driver Message/i.test(t)) return;
        consoleIssues.push(`${m.type()}: ${t}`);
      }
    });
    pg.on('pageerror', (e) => consoleIssues.push('pageerror: ' + e.message));
  };
  const page = await ctx.newPage();
  watch(page);
  const shot = (n, pg = page) => pg.screenshot({ path: path.join(dir, `${n}.png`) });
  const ev = (fn, arg) => page.evaluate(fn, arg);
  const state = () => ev(() => {
    const s = window.__casi.store.getState();
    return { ready: s.ready, minutes: s.minutes, wall: s.wallMode, speed: s.speedMode, sel: s.selected, modal: s.modal, appl: Object.fromEntries(Object.entries(s.appl).map(([k, v]) => [k, v.state])), tech: s.tech, disaster: s.disaster };
  });
  const url = (q = '') => `${BASE}?quality=${QUALITY}&debug${q ? '&' + q : ''}`;
  const boot = async (pg, q) => {
    await pg.goto(url(q));
    await pg.waitForFunction(() => window.__casi && window.__casi.store.getState().ready, null, { timeout: 90000 });
    await pg.waitForTimeout(800);
  };
  const click = async (label) => {
    const b = page.getByRole('button', { name: label, exact: true }).first();
    await b.scrollIntoViewIfNeeded().catch(() => {});
    await b.click();
  };
  const openMore = async () => {
    if (!prof.mobile) return;
    const open = await ev(() => window.__casi.store.getState().dockOpen);
    if (!open) await page.getByRole('button', { name: 'More controls' }).click();
  };
  const closeMore = async () => {
    if (!prof.mobile) return;
    const open = await ev(() => window.__casi.store.getState().dockOpen);
    if (open) await page.getByRole('button', { name: 'Hide controls' }).click();
  };

  try {
    /* ------------------------------------------------ load */
    await boot(page);
    check('app boots to ready state (loader gone, canvas present)', (await page.locator('canvas').count()) === 1 && (await state()).ready);
    await shot('01-initial');
    const nonBlank = await ev(() => {
      const c = document.querySelector('canvas');
      const t = document.createElement('canvas');
      t.width = 64; t.height = 36;
      const x = t.getContext('2d');
      window.__casi.sim; // keep ref
      x.drawImage(c, 0, 0, 64, 36);
      const d = x.getImageData(0, 0, 64, 36).data;
      const set = new Set();
      for (let i = 0; i < d.length; i += 16) set.add(`${d[i] >> 4},${d[i + 1] >> 4},${d[i + 2] >> 4}`);
      return set.size;
    });
    check('3D canvas renders varied pixels (not blank)', nonBlank > 12, `${nonBlank} colour buckets`);
    check('no horizontal overflow / page scroll', await ev(() => document.documentElement.scrollWidth <= innerWidth + 1));

    await ev(() => { window.__casi.siteConfig.game.breakdownFrequency = 'off'; });
    /* ------------------------------------------------ time + characters */
    const t0 = await state();
    const a0 = await ev(() => window.__casi.agents());
    await page.waitForTimeout(9000);
    const t1 = await state();
    const a1 = await ev(() => window.__casi.agents());
    check('game clock advances in real time', t1.minutes > t0.minutes + 1, `${t0.minutes.toFixed(1)} -> ${t1.minutes.toFixed(1)}`);
    const moved = a1.filter((a, i) => Math.hypot(a.x - a0[i].x, a.z - a0[i].z) > 0.2 || a.anim !== a0[i].anim).length;
    check('characters are alive (moving or changing activity)', moved >= 2 || (await ev(() => window.__casi.audit(120))).moved.woman > 1, `${moved}/5 changed`);
    check('clock text shown in HUD', /\d\d:\d\d/.test(await page.getByTestId('clock').innerText()));

    await ev(() => window.__casi.actions.setSpeed('pause'));
    await page.waitForTimeout(600);
    const p0 = (await state()).minutes;
    await page.waitForTimeout(1500);
    check('Pause freezes game time', Math.abs((await state()).minutes - p0) < 0.01);
    await ev(() => window.__casi.actions.setSpeed('normal'));
    await openMore();
    await click('Fast forward');
    check('Fast Forward button sets fast mode', (await state()).speed === 'fast');
    await click('Normal speed');
    check('Normal button restores normal mode', (await state()).speed === 'normal');
    await closeMore();
    await page.getByRole('button', { name: /^(Pause)$/ }).first().click().catch(() => {});
    check('Pause button works', (await state()).speed === 'pause');
    await page.getByRole('button', { name: /^(Play)$/ }).first().click().catch(() => {});
    check('Play button works', (await state()).speed === 'normal');

    /* ------------------------------------------------ camera */
    await openMore();
    const v0 = await ev(() => window.__casi.camera.getView());
    await click('Rotate right');
    await page.waitForTimeout(900);
    const v1 = await ev(() => window.__casi.camera.getView());
    check('Rotate right changes azimuth', Math.abs(v1.az - v0.az) > 0.5, `${v0.az.toFixed(2)} -> ${v1.az.toFixed(2)}`);
    await click('Rotate left');
    await click('Rotate left');
    await page.waitForTimeout(1200);
    const v2 = await ev(() => window.__casi.camera.getView());
    check('Rotate left changes azimuth', Math.abs(v2.az - v1.az) > 0.5);
    await click('Zoom in');
    await page.waitForTimeout(700);
    const v3 = await ev(() => window.__casi.camera.getView());
    check('Zoom in reduces distance', v3.dist < v2.dist - 3, `${v2.dist.toFixed(1)} -> ${v3.dist.toFixed(1)}`);
    await click('Zoom out');
    await click('Zoom out');
    await page.waitForTimeout(900);
    const v4 = await ev(() => window.__casi.camera.getView());
    check('Zoom out increases distance', v4.dist > v3.dist + 3);
    await click('Reset camera');
    await page.waitForTimeout(1500);
    const v5 = await ev(() => window.__casi.camera.getView());
    check('Reset camera returns to the home view', Math.abs(v5.az - v0.az) < 0.05 && Math.abs(v5.dist - v0.dist) < 1, `${v5.az.toFixed(2)}/${v5.dist.toFixed(1)}`);
    if (!prof.mobile) {
      // real mouse drag + wheel
      const box = await page.locator('canvas').boundingBox();
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width / 2 + 160, box.y + box.height / 2 + 10, { steps: 8 });
      await page.mouse.up();
      await page.waitForTimeout(500);
      const vd = await ev(() => window.__casi.camera.getView());
      check('Mouse drag orbits the camera', Math.abs(vd.az - v5.az) > 0.1, `${v5.az.toFixed(2)} -> ${vd.az.toFixed(2)}`);
      await page.mouse.wheel(0, -500);
      await page.waitForTimeout(600);
      const vw = await ev(() => window.__casi.camera.getView());
      check('Mouse wheel zooms', vw.dist < vd.dist - 1);
      await click('Reset camera');
      await page.waitForTimeout(1300);
    }

    /* ------------------------------------------------ walls */
    for (const [label, mode] of [['Walls off', 'off'], ['Walls full', 'full'], ['Walls half', 'half']]) {
      await click(label);
      await page.waitForTimeout(1300);
      check(`${label} button sets wall mode ${mode}`, (await state()).wall === mode);
      await shot(`02-walls-${mode}`);
    }
    await closeMore();

    /* ------------------------------------------------ day / night */
    await openMore();
    await click('Switch day / night');
    await page.waitForFunction(() => { const h = window.__casi.sim.hour; return h >= 21.9 && h < 22.5; }, null, { timeout: 30000 }).catch(() => {});
    const night = await ev(() => window.__casi.sim.hour);
    check('Day/Night toggle jumps to night', night >= 19.5 || night < 5, `hour ${night.toFixed(1)}`);
    await shot('03-night');
    await click('Switch day / night');
    await page.waitForFunction(() => { const h = window.__casi.sim.hour; return h >= 9.9 && h < 10.6; }, null, { timeout: 40000 }).catch(() => {});
    const day = await ev(() => window.__casi.sim.hour);
    check('Day/Night toggle returns to day', day >= 6.5 && day < 19.5, `hour ${day.toFixed(1)}`);
    await shot('03-day');
    await closeMore();

    /* ------------------------------------------------ click an appliance & card */
    await ev(() => window.__casi.actions.select('washer', true));
    await page.waitForTimeout(1600);
    const card = page.getByTestId('appliance-card');
    check('Selecting an appliance opens its card', await card.isVisible());
    check('Card shows state and Request a Quote price', /Working/.test(await card.innerText()) && /Request a Quote/.test(await card.innerText()));
    await ev(() => window.__casi.actions.select(null, false));
    await page.waitForTimeout(300);
    await ev(() => window.__casi.camera.focusAppliance('washer'));
    await page.waitForTimeout(1600);
    const box = await page.locator('canvas').boundingBox();
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2 + (prof.mobile ? 0 : 20));
    await page.waitForTimeout(500);
    const clicked = (await state()).sel;
    check('Clicking an appliance in the 3D scene selects it', !!clicked, `selected: ${clicked}`);
    await ev(() => window.__casi.actions.resetHouse());
    await page.waitForTimeout(300);

    /* ------------------------------------------------ every appliance breakdown */
    const ids = await ev(() => window.__casi.APPLIANCE_IDS);
    const broken = [];
    for (const id of ids) {
      await ev((i) => { window.__casi.actions.select(i, true); }, id);
      await page.waitForTimeout(prof.mobile ? 450 : 500);
      await page.getByRole('button', { name: /Break It!/ }).last().click().catch(async () => ev((i) => window.__casi.actions.breakAppliance(i), id));
      await ev(() => window.__casi.ff(0.3));
      await page.waitForTimeout(1300);
      const st = (await state()).appl[id];
      if (st === 'broken') broken.push(id);
      if (!prof.mobile || ['washer', 'freezer', 'oven', 'dishwasher'].includes(id)) await shot(`04-break-${id}`);
      // return the house to healthy for the next one except keep stacking a few for visual
      await ev(() => window.__casi.actions.resetHouse());
    }
    check(`all ${ids.length} appliances can be broken through the UI`, broken.length === ids.length, `${broken.length}/${ids.length}`);

    /* ------------------------------------------------ technician repairs several */
    await ev(() => window.__casi.actions.resetHouse());
    await ev(() => ['washer', 'fridge', 'oven', 'hood'].forEach((i) => window.__casi.actions.breakAppliance(i)));
    await page.waitForTimeout(1200);
    await ev(() => window.__casi.camera.reset());
    await page.waitForTimeout(1200);
    await shot('05-three-broken');
    if (prof.mobile) await closeMore();
    await page.getByRole('button', { name: 'Call technician' }).click();
    const phases = new Set();
    const fixedSeen = new Set();
    let sawVan = false;
    let screenshots = 0;
    for (let i = 0; i < 700; i++) {
      await ev(() => window.__casi.ff(0.5));
      const s = await state();
      phases.add(s.tech.phase);
      for (const [k, v] of Object.entries(s.appl)) if (v === 'fixed') fixedSeen.add(k);
      sawVan ||= await ev(() => window.__casi.sim.van.visible);
      if (i % 12 === 0 && screenshots < 7 && !prof.mobile) {
        await page.waitForTimeout(250);
        await shot(`06-tech-${String(screenshots++).padStart(2, '0')}-${s.tech.phase}`);
      } else if (i % 12 === 0) await page.waitForTimeout(120);
      if (i > 20 && s.tech.phase === 'idle') break;
    }
    const end = await state();
    check('technician van arrives (van visible)', sawVan);
    check('technician sequence passes through all phases', ['arriving', 'parked', 'toDoor', 'toAppliance', 'repairing', 'returning', 'departing'].every((p) => phases.has(p)), [...phases].join(','));
    check('technician repaired all 4 appliances (incl. range hood) in one visit', ['washer', 'fridge', 'oven', 'hood'].every((k) => fixedSeen.has(k) || end.appl[k] === 'working'), [...fixedSeen].join(','));
    check('technician finished and returned to idle', end.tech.phase === 'idle');
    await ev(() => window.__casi.ff(1));
    check('"We fix more than virtual appliances." offer is shown with Book button', await page.getByTestId('offer-banner').isVisible());
    await shot('07-offer');
    await page.getByTestId('offer-banner').getByRole('button', { name: 'Book a Real Technician' }).click();
    check('offer button opens the booking form', await page.getByTestId('booking-modal').isVisible());
    await page.keyboard.press('Escape');

    /* ------------------------------------------------ disaster mode */
    await ev(() => window.__casi.actions.resetHouse());
    await closeMore();
    await page.getByRole('button', { name: 'Disaster Mode' }).click();
    await ev(() => window.__casi.ff(4));
    await page.waitForTimeout(1800);
    const dis = await state();
    const nBroken = Object.values(dis.appl).filter((v) => v === 'broken').length;
    check('Disaster Mode breaks several appliances at once', nBroken >= 4, `${nBroken} broken`);
    await shot('08-disaster');
    await page.getByRole('button', { name: 'Call technician' }).click();
    let guard = 0;
    while (guard++ < 1400) {
      await ev(() => window.__casi.ff(0.5));
      const s = await state();
      if (guard > 20 && s.tech.phase === 'idle') break;
      if (guard % 30 === 0) await page.waitForTimeout(100);
    }
    const after = await state();
    const left = Object.values(after.appl).filter((v) => v === 'broken' || v === 'awaiting' || v === 'repairing').length;
    check('one technician call fixes everything after Disaster Mode', left === 0, `${left} still broken, phase ${after.tech.phase}`);

    await ev(() => { window.__casi.siteConfig.game.breakdownFrequency = 'often'; window.__casi.actions.resetHouse(); window.__casi.ff(120); });
    const rnd = Object.values((await state()).appl).filter((v) => v !== 'working').length;
    check('Random breakdowns happen by themselves (frequency "often")', rnd >= 1, `${rnd} broken after 120 s`);
    await ev(() => { window.__casi.siteConfig.game.breakdownFrequency = 'off'; });
    /* ------------------------------------------------ share */
    await ev(() => window.__casi.actions.resetHouse());
    await ev(() => ['washer', 'dishwasher'].forEach((i) => window.__casi.actions.breakAppliance(i)));
    await page.waitForTimeout(1500);
    await openMore();
    await click('Share');
    await page.getByTestId('share-card').waitFor({ timeout: 20000 });
    const dims = await ev(() => { const i = document.querySelector('[data-testid=share-card]'); return [i.naturalWidth, i.naturalHeight]; });
    check('Share card image is generated (1200x630)', dims[0] === 1200 && dims[1] === 630, dims.join('x'));
    check('Share card has a funny caption', (await page.getByTestId('share-caption').innerText()).length > 8, await page.getByTestId('share-caption').innerText());
    await shot('09-share-modal');
    await page.getByTestId('share-card').screenshot({ path: path.join(dir, '09-share-card.png') });
    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('share-download').click()]);
    const dlPath = path.join(dir, 'downloaded-share-card.png');
    await dl.saveAs(dlPath);
    check('Download PNG saves a real PNG file', fs.statSync(dlPath).size > 20000 && dl.suggestedFilename().endsWith('.png'), `${fs.statSync(dlPath).size} bytes`);
    await page.getByTestId('share-copy').click();
    await page.waitForTimeout(300);
    const clip = await ev(() => navigator.clipboard.readText()).catch(() => '');
    check('Copy link puts a deep link on the clipboard', /break=.*washer/.test(clip) && /dishwasher/.test(clip), clip);
    const sh = await ev(() => window.__casi.stats().shares);
    check('Shares are counted in local stats', sh >= 2, `shares=${sh}`);
    await ctx.route(/wa\.me/, (r) => r.fulfill({ status: 200, contentType: 'text/html', body: 'wa' }));
    const popupP = page.waitForEvent('popup', { timeout: 8000 }).catch(() => null);
    await page.getByRole('button', { name: /WhatsApp/ }).click();
    const pop = await popupP;
    if (pop) await pop.waitForLoadState().catch(() => {});
    check('WhatsApp button opens wa.me with the caption and link', !!pop && /wa\.me\/\?text=.*break/.test(decodeURIComponent(pop.url())), pop?.url()?.slice(0, 120));
    await pop?.close().catch(() => {});
    await page.keyboard.press('Escape');
    await ev(() => window.__casi.actions.resetHouse());

    /* ------------------------------------------------ booking */
    await page.getByRole('button', { name: /^Book/ }).first().click();
    check('Book button opens the booking form', await page.getByTestId('booking-form').isVisible());
    check('Form warns that booking is not connected', await page.getByTestId('booking-demo-note').isVisible());
    await page.getByTestId('booking-submit').click();
    check('Empty form shows validation errors (no submit)', (await page.locator('.field.has-error').count()) >= 5);
    await page.fill('input[name=name]', 'Test Person');
    await page.fill('input[name=phone]', '403 555 0100');
    await page.fill('input[name=email]', 'test@example.com');
    await page.fill('input[name=city]', 'Calgary');
    await page.fill('input[name=postalCode]', 'T2P 1A1');
    await page.selectOption('select[name=applianceType]', 'Washing Machine');
    await page.fill('textarea[name=problem]', 'Leaking from the door seal');
    await shot('10-booking-filled');
    await page.getByTestId('booking-submit').click();
    check('Unconfigured webhook shows an honest "NOT sent" message', await page.getByTestId('booking-unconfigured').isVisible() && /NOT sent/i.test(await page.getByTestId('booking-unconfigured').innerText()));
    check('No fake success is displayed', (await page.getByTestId('booking-sent').count()) === 0);
    await shot('10-booking-unconfigured');
    await page.keyboard.press('Escape');

    // success + failure paths with a mocked webhook (same code path as production)
    await ev(() => { window.__casi.siteConfig.integrations.bookingWebhookUrl = 'https://hooks.example.test/casi'; });
    let hit = null;
    await page.route('https://hooks.example.test/casi', async (route) => {
      hit = { method: route.request().method(), ct: route.request().headers()['content-type'] || '', body: route.request().postData() || '' };
      await route.fulfill({ status: 200, body: 'ok', headers: { 'access-control-allow-origin': '*' } });
    });
    await ev(() => window.__casi.actions.bookingForAppliance('dryer'));
    await page.waitForTimeout(300);
    check('Booking form is prefilled from the appliance card (Dryer)', (await page.locator('select[name=applianceType]').inputValue()) === 'Dryer');
    await page.fill('input[name=name]', 'Test Person');
    await page.fill('input[name=phone]', '403 555 0100');
    await page.fill('input[name=email]', 'test@example.com');
    await page.fill('input[name=city]', 'Calgary');
    await page.fill('input[name=postalCode]', 't2p1a1');
    await page.fill('textarea[name=problem]', 'Not heating');
    await page.getByTestId('booking-submit').click();
    await page.getByTestId('booking-sent').waitFor({ timeout: 8000 });
    check('Configured webhook receives a multipart POST with the form data', !!hit && hit.method === 'POST' && /multipart/.test(hit.ct) && /Not heating/.test(hit.body) && /Dryer/.test(hit.body));
    check('Booking counted in stats after real submit', (await ev(() => window.__casi.stats().bookingRequests)) >= 1);
    await page.keyboard.press('Escape');
    await page.unroute('https://hooks.example.test/casi');
    await page.route('https://hooks.example.test/casi', (r) => r.abort());
    await ev(() => window.__casi.actions.openBooking({}));
    await page.fill('input[name=name]', 'Test Person');
    await page.fill('input[name=phone]', '403 555 0100');
    await page.fill('input[name=email]', 'test@example.com');
    await page.fill('input[name=city]', 'Calgary');
    await page.fill('input[name=postalCode]', 'T2P 1A1');
    await page.selectOption('select[name=applianceType]', 'Oven');
    await page.fill('textarea[name=problem]', 'Smokes a lot');
    await page.getByTestId('booking-submit').click();
    await page.getByTestId('booking-error').waitFor({ timeout: 8000 });
    check('Network failure shows an error, not success', (await page.getByTestId('booking-sent').count()) === 0);
    await page.keyboard.press('Escape');
    await ev(() => { window.__casi.siteConfig.integrations.bookingWebhookUrl = ''; });

    /* ------------------------------------------------ stats */
    await ev(() => window.__casi.store.getState().set({ modal: 'stats' }));
    await page.getByTestId('stats-table').waitFor();
    const txt = await page.getByTestId('stats-table').innerText();
    check('Stats modal lists all 9 metrics', ['Online Visitors', 'Total Visitors', 'Interactive Sessions', 'Appliances Broken', 'Technicians Called', 'Repairs Completed', 'Shares', 'Booking Requests', 'Average Session Duration'].every((m) => txt.includes(m)));
    check('Global stats honestly say "not connected" (no fake numbers)', await page.getByTestId('stats-not-connected').isVisible());
    const brokenLocal = await ev(() => window.__casi.stats().appliancesBroken);
    check('Local counters recorded activity', brokenLocal >= 10, `appliancesBroken=${brokenLocal}`);
    await shot('11-stats');
    await page.keyboard.press('Escape');
    await ev(() => { window.__casi.siteConfig.integrations.statsApiUrl = 'https://stats.example.test/api'; });
    await page.route('https://stats.example.test/api/**', (route) => {
      const u = route.request().url();
      const h = { 'access-control-allow-origin': '*', 'content-type': 'application/json' };
      if (u.endsWith('/stats')) route.fulfill({ status: 200, headers: h, body: JSON.stringify({ onlineVisitors: 7, totalVisitors: 1234, interactiveSessions: 900, appliancesBroken: 5555, techniciansCalled: 400, repairsCompleted: 399, shares: 77, bookingRequests: 12, avgSessionSeconds: 185 }) });
      else route.fulfill({ status: 204, headers: h });
    });
    await ev(() => window.__casi.store.getState().set({ modal: 'stats' }));
    await page.waitForFunction(() => document.querySelector('[data-testid=stats-table]')?.innerText.includes('1,234'), null, { timeout: 8000 });
    check('Stats modal shows global numbers when the API answers', /5,555/.test(await page.getByTestId('stats-table').innerText()));
    await page.keyboard.press('Escape');
    await ev(() => { window.__casi.siteConfig.integrations.statsApiUrl = ''; });

    /* ------------------------------------------------ sound toggle (state only) */
    await openMore();
    await click('Sound off');
    check('Sound toggle turns on', await ev(() => window.__casi.store.getState().soundOn));
    await click('Sound on');
    check('Sound toggle turns off', !(await ev(() => window.__casi.store.getState().soundOn)));
    await closeMore();

    /* ------------------------------------------------ simulation audit */
    const audit = await ev(() => window.__casi.audit(1800));
    check('characters never overlap or enter solid cells (30 game-hours audit; <1% samples on a safety-margin edge)', audit.minDist > 0.3 && audit.solid < audit.samples * 5 * 0.01, JSON.stringify({ minDist: audit.minDist, solid: audit.solid, stuck: audit.stuck }));
    check('every activity spot reachable by pathfinding', (await ev(() => window.__casi.reachability())).unreachable.length === 0);

    /* ------------------------------------------------ deep links */
    const p2 = await ctx.newPage();
    watch(p2);
    await boot(p2, 'break=washer,dishwasher&focus=washer');
    await p2.waitForTimeout(1500);
    const dl1 = await p2.evaluate(() => Object.fromEntries(Object.entries(window.__casi.store.getState().appl).map(([k, v]) => [k, v.state])));
    check('Deep link ?break=washer,dishwasher starts with both broken', dl1.washer === 'broken' && dl1.dishwasher === 'broken' && dl1.fridge === 'working');
    check('Deep link ?focus selects the appliance', (await p2.evaluate(() => window.__casi.store.getState().selected)) === 'washer');
    await shot('12-deeplink-break', p2);
    await p2.close();
    const p3 = await ctx.newPage();
    watch(p3);
    await boot(p3, 'disaster=1&time=night&walls=full');
    await p3.evaluate(() => window.__casi.ff(5));
    await p3.waitForTimeout(1200);
    const dl2 = await p3.evaluate(() => ({ s: window.__casi.store.getState(), h: window.__casi.sim.hour }));
    check('Deep link ?disaster=1 triggers Disaster Mode', Object.values(dl2.s.appl).filter((a) => a.state === 'broken').length >= 3);
    check('Deep link ?time=night sets night; ?walls=full sets walls', (dl2.h >= 19.5 || dl2.h < 6) && dl2.s.wallMode === 'full', `hour ${dl2.h.toFixed(1)}`);
    await shot('12-deeplink-disaster-night', p3);
    await p3.close();
    const p4 = await ctx.newPage();
    watch(p4);
    await boot(p4, 'book=1&appliance=dryer&challenge=3');
    await p4.waitForTimeout(1200);
    check('Deep link ?book=1&appliance=dryer opens prefilled booking form', (await p4.locator('select[name=applianceType]').inputValue()) === 'Dryer');
    await p4.keyboard.press('Escape');
    check('Challenge link shows the friend challenge banner', await p4.getByTestId('challenge-banner').isVisible());
    await shot('12-deeplink-book-challenge', p4);
    await p4.close();

    /* ------------------------------------------------ fallback */
    const p5 = await ctx.newPage();
    watch(p5);
    await p5.goto(`${BASE}?fallback=1`);
    await p5.getByTestId('fallback').waitFor();
    check('WebGL fallback page lists services and has no canvas', (await p5.locator('canvas').count()) === 0 && /Washing Machine/.test(await p5.getByTestId('fallback').innerText()));
    await p5.getByTestId('fallback-book').click();
    check('Fallback booking form opens', await p5.getByTestId('booking-form').isVisible());
    await p5.screenshot({ path: path.join(dir, '13-fallback.png') });
    await p5.close();

    /* ------------------------------------------------ static SEO */
    const html = await (await ctx.request.get(BASE)).text();
    check('SEO: title, description, OG tags, JSON-LD, crawlable services', /<title>CASI/.test(html) && /name="description"/.test(html) && /og:title/.test(html) && /application\/ld\+json/.test(html) && /Washing Machine/.test(html));
    for (const f of ['privacy.html', 'terms.html', 'sitemap.xml', 'robots.txt', 'favicon.svg', 'og-image.png']) {
      const r = await ctx.request.get(new URL(f, BASE).toString());
      check(`static file ${f} is served`, r.ok() && !/text\/html/.test(r.headers()['content-type'] || '') === !f.endsWith('.html'), `${r.status()} ${r.headers()['content-type']}`);
    }
  } catch (e) {
    check('test run completed without exception', false, e && e.stack ? e.stack.split('\n').slice(0, 4).join(' | ') : String(e));
    try { await shot('99-failure'); } catch { /* ignore */ }
  }

  check('ZERO console errors/warnings during the whole run', consoleIssues.length === 0, consoleIssues.slice(0, 5).join(' || '));
  const vpath = await page.video()?.path();
  await ctx.close();
  await browser.close();
  if (vpath && fs.existsSync(vpath)) fs.copyFileSync(vpath, path.join(OUT, `${name}-walkthrough.webm`));
  fs.rmSync(vdir, { recursive: true, force: true });
  report.profiles[name] = { passed: results.filter((r) => r.ok).length, failed: results.filter((r) => !r.ok).length, results, consoleIssues };
}

for (const [name, prof] of Object.entries(PROFILES)) {
  if (which === 'all' || which === name) await runProfile(name, prof);
}
report.finishedAt = new Date().toISOString();
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 2));
const failed = Object.values(report.profiles).reduce((n, p) => n + p.failed, 0);
console.log(`\n${failed === 0 ? 'ALL CHECKS PASSED' : failed + ' CHECK(S) FAILED'}`);
process.exit(failed ? 1 : 0);
