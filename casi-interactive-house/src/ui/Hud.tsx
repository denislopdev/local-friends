import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { siteConfig } from '../config/site.config';
import { APPLIANCE_IDS } from '../core/appliances';
import { isBroken, useGame } from '../core/store';
import { t, type StringKey } from '../i18n';
import { en } from '../i18n/en';
import { actions } from '../sim/actions';
import { cameraApi } from '../scene/cameraApi';
import { Icon } from './icons';
import { uiClick } from '../audio';

function Btn({ icon, label, tip, onClick, active, badge, cls, text, disabled }: { icon: string; label?: string; tip: StringKey | string; onClick: () => void; active?: boolean; badge?: number; cls?: string; text?: string; disabled?: boolean }) {
  const tipText = tip in en ? t(tip as StringKey) : tip;
  return (
    <button
      type="button"
      className={`btn ${cls ?? ''} ${active ? 'on' : ''}`}
      data-tip={tipText}
      aria-label={label ?? tipText}
      aria-pressed={active === undefined ? undefined : active}
      disabled={disabled}
      onClick={() => {
        uiClick();
        onClick();
      }}
    >
      <Icon name={icon} />
      {text && <span className="btn-text">{text}</span>}
      {badge ? <span className="badge">{badge}</span> : null}
    </button>
  );
}

function periodOf(h: number): { label: string; icon: string } {
  if (h >= 5 && h < 11.5) return { label: 'Morning', icon: 'sun' };
  if (h >= 11.5 && h < 17) return { label: 'Day', icon: 'sun' };
  if (h >= 17 && h < 20.5) return { label: 'Evening', icon: 'sun' };
  return { label: 'Night', icon: 'moon' };
}

export function Clock() {
  const minutes = useGame((s) => s.minutes);
  const day = useGame((s) => s.day);
  const paused = useGame((s) => s.speedMode === 'pause');
  const fast = useGame((s) => s.speedMode === 'fast');
  const h = (minutes / 60) % 24;
  const hh = Math.floor(h);
  const mm = Math.floor((h - hh) * 60);
  const p = periodOf(h);
  return (
    <div className="clock" role="timer" aria-label="Game time">
      <Icon name={p.icon} size={18} />
      <b data-testid="clock">{String(hh).padStart(2, '0')}:{String(mm).padStart(2, '0')}</b>
      <span className="clock-sub">
        Day {day} &middot; {p.label}
        {paused ? ' · Paused' : fast ? ' · x4' : ''}
      </span>
    </div>
  );
}

function enterFullscreen() {
  const el = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => Promise<void> };
  const doc = document as Document & { webkitFullscreenElement?: Element; webkitExitFullscreen?: () => void };
  if (document.fullscreenElement || doc.webkitFullscreenElement) {
    (document.exitFullscreen ?? doc.webkitExitFullscreen)?.call(document);
    return;
  }
  const req = el.requestFullscreen ?? el.webkitRequestFullscreen;
  if (!req) {
    useGame.getState().toast('Fullscreen is not supported by this browser. Try adding the page to your home screen.', 'info');
    return;
  }
  Promise.resolve(req.call(el)).catch(() => useGame.getState().toast('Fullscreen was blocked by the browser.', 'info'));
}

export function useFullscreenFlag() {
  const set = useGame((s) => s.set);
  useEffect(() => {
    const h = () => set({ fullscreen: !!document.fullscreenElement });
    document.addEventListener('fullscreenchange', h);
    return () => document.removeEventListener('fullscreenchange', h);
  }, [set]);
}

export function TopBar() {
  const broken = useGame((s) => APPLIANCE_IDS.filter((id) => isBroken(s.appl[id].state)).length);
  return (
    <header className="topbar">
      <div className="brand" aria-label={siteConfig.company.name}>
        <span className="brand-mark">CASI</span>
        <span className="brand-sub">Interactive House</span>
      </div>
      <Clock />
      <div className="top-actions">
        {broken > 0 && (
          <span className="pill warn" data-testid="broken-count">
            {broken} broken
          </span>
        )}
        <Btn icon="book" tip="Book a real technician" text="Book" cls="cta top-book" onClick={() => actions.openBooking({ source: 'topbar' })} />
        <Btn icon="stats" tip="ui.stats" onClick={() => useGame.setState({ modal: 'stats' })} cls="top-stats" />
        <Btn icon="info" tip="ui.about" onClick={() => useGame.setState({ modal: 'about' })} />
      </div>
    </header>
  );
}

function Group({ children, label }: { children: ReactNode; label: string }) {
  return (
    <div className="group" role="group" aria-label={label}>
      {children}
    </div>
  );
}

export function Dock() {
  const speed = useGame((s) => s.speedMode);
  const walls = useGame((s) => s.wallMode);
  const sound = useGame((s) => s.soundOn);
  const volume = useGame((s) => s.volume);
  const open = useGame((s) => s.dockOpen);
  const fs = useGame((s) => s.fullscreen);
  const night = useGame((s) => {
    const h = (s.minutes / 60) % 24;
    return h >= 19.5 || h < 6.5;
  });
  const broken = useGame((s) => APPLIANCE_IDS.filter((id) => s.appl[id].state === 'broken').length);
  const set = useGame((s) => s.set);
  return (
    <nav className={`dock ${open ? 'dock--open' : ''}`} aria-label="Game controls">
      <div className="dock-row primary">
        <Group label="Time">
          <Btn icon={speed === 'pause' ? 'play' : 'pause'} tip={speed === 'pause' ? 'time.play' : 'time.pause'} onClick={() => actions.setSpeed(speed === 'pause' ? 'normal' : 'pause')} active={speed === 'pause'} cls="m-show" />
          <Btn icon="play" tip="time.play" onClick={() => actions.setSpeed('normal')} active={speed === 'normal'} cls="m-hide" />
          <Btn icon="pause" tip="time.pause" onClick={() => actions.setSpeed('pause')} active={speed === 'pause'} cls="m-hide" />
        </Group>
        <Group label="Game">
          <Btn icon="hammer" tip="game.break" text="Break It!" cls="danger" onClick={() => actions.breakSelectedOrRandom()} />
          <Btn icon="wrench" tip="game.tech" text="Technician" cls="good" badge={broken} onClick={() => actions.callTechnician()} />
          <Btn icon="disaster" tip="game.disaster" text="Disaster" cls="warn" onClick={() => actions.disasterMode()} />
        </Group>
        <button type="button" className={`btn more-btn ${open ? 'on' : ''}`} aria-expanded={open} aria-label={open ? t('ui.less') : t('ui.more')} data-tip={open ? t('ui.less') : t('ui.more')} onClick={() => set({ dockOpen: !open })}>
          <Icon name={open ? 'close' : 'more'} />
        </button>
      </div>
      <div className="dock-row secondary">
        <Group label="Speed">
          <Btn icon="normal" tip="time.normal" onClick={() => actions.setSpeed('normal')} active={speed === 'normal'} />
          <Btn icon="fast" tip="time.fast" onClick={() => actions.setSpeed('fast')} active={speed === 'fast'} />
          <Btn icon={night ? 'sun' : 'moon'} tip="time.daynight" onClick={() => actions.toggleDayNight()} />
        </Group>
        <Group label="Camera">
          <Btn icon="plus" tip="cam.zoomIn" onClick={() => cameraApi.zoom(0.75)} />
          <Btn icon="minus" tip="cam.zoomOut" onClick={() => cameraApi.zoom(1.33)} />
          <Btn icon="rotL" tip="cam.rotateL" onClick={() => cameraApi.rotate(-45)} />
          <Btn icon="rotR" tip="cam.rotateR" onClick={() => cameraApi.rotate(45)} />
          <Btn icon="reset" tip="cam.reset" onClick={() => cameraApi.reset()} />
        </Group>
        <Group label="Walls">
          <Btn icon="wallsOff" tip="walls.off" onClick={() => actions.setWalls('off')} active={walls === 'off'} />
          <Btn icon="wallsHalf" tip="walls.half" onClick={() => actions.setWalls('half')} active={walls === 'half'} />
          <Btn icon="wallsFull" tip="walls.full" onClick={() => actions.setWalls('full')} active={walls === 'full'} />
        </Group>
        <Group label="More">
          <Btn icon="next" tip="game.next" onClick={() => actions.nextBreakdown()} />
          <Btn icon="trash" tip="game.reset" onClick={() => actions.resetHouse()} />
          <Btn icon="share" tip="ui.share" onClick={() => set({ modal: 'share' })} />
          <Btn icon={sound ? 'soundOn' : 'soundOff'} tip={sound ? 'ui.soundOn' : 'ui.soundOff'} active={sound} onClick={() => actions.toggleSound()} />
          {sound && <input className="vol" type="range" min={0} max={1} step={0.05} value={volume} aria-label="Volume" onChange={(e) => set({ volume: Number(e.target.value) })} />}
          <Btn icon={fs ? 'exitFull' : 'full'} tip={fs ? 'ui.exitFullscreen' : 'ui.fullscreen'} onClick={enterFullscreen} />
        </Group>
      </div>
    </nav>
  );
}

export function CornerCredit() {
  const { buyMeACoffeeUrl, creditText } = siteConfig.integrations;
  return (
    <div className="credit">
      {buyMeACoffeeUrl ? (
        <a className="bmc" href={buyMeACoffeeUrl} target="_blank" rel="noopener noreferrer">
          &#9749; Buy Me a Coffee
        </a>
      ) : null}
      <span>{creditText}</span>
    </div>
  );
}
