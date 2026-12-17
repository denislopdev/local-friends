import { useEffect, useMemo } from 'react';
import { useGame } from '../core/store';
import { actions } from '../sim/actions';
import { Icon } from './icons';
import { logoCanvas } from '../assets/logoCanvas';
import { siteConfig } from '../config/site.config';

export function Toasts() {
  const toasts = useGame((s) => s.toasts);
  const dismiss = useGame((s) => s.dismissToast);
  return (
    <div className="toasts" aria-live="polite" role="status">
      {toasts.map((t) => (
        <ToastItem key={t.id} id={t.id} text={t.text} kind={t.kind} ttl={t.ttl} action={t.action} onDone={() => dismiss(t.id)} />
      ))}
    </div>
  );
}

function ToastItem({ text, kind, ttl, action, onDone }: { id: number; text: string; kind: string; ttl: number; action?: { label: string; run: () => void }; onDone: () => void }) {
  useEffect(() => {
    const h = setTimeout(onDone, ttl);
    return () => clearTimeout(h);
  }, [ttl, onDone]);
  return (
    <div className={`toast toast-${kind}`}>
      <span>{text}</span>
      {action && (
        <button
          type="button"
          onClick={() => {
            action.run();
            onDone();
          }}
        >
          {action.label}
        </button>
      )}
    </div>
  );
}

export function OfferBanner() {
  const offer = useGame((s) => s.offer);
  const idle = useGame((s) => s.tech.phase === 'idle' || s.tech.phase === 'departing');
  const modal = useGame((s) => s.modal);
  if (!offer || !idle || modal) return null;
  return (
    <div className="offer" data-testid="offer-banner" role="region" aria-label="Real repair offer">
      <div>
        <b>We fix more than virtual appliances.</b>
        <span>Real technicians, real repairs.</span>
      </div>
      <button type="button" className="btn-lg cta" onClick={() => actions.openBooking({ source: 'after-repair' })}>
        <Icon name="book" size={18} /> Book a Real Technician
      </button>
      <button type="button" className="offer-x" aria-label="Dismiss" onClick={() => useGame.setState({ offer: false })}>
        <Icon name="close" size={16} />
      </button>
    </div>
  );
}

export function ChallengeBanner() {
  const ch = useGame((s) => s.challenge);
  if (!ch) return null;
  const n = parseInt(ch, 10);
  return (
    <div className="challenge" data-testid="challenge-banner">
      <Icon name="challenge" size={20} />
      <span>{n > 0 ? `A friend broke ${n} appliance${n === 1 ? '' : 's'}. Can you break more?` : 'A friend challenged you: break the house!'}</span>
      <button type="button" aria-label="Dismiss" onClick={() => useGame.setState({ challenge: null })}>
        <Icon name="close" size={16} />
      </button>
    </div>
  );
}

export function LogoImg({ width = 200, onDark = false, tagline = false }: { width?: number; onDark?: boolean; tagline?: boolean }) {
  const h = Math.round(width * 0.4);
  const url = useMemo(() => {
    try {
      return logoCanvas(width * 2, h * 2, { onDark, tagline }).toDataURL();
    } catch {
      return '';
    }
  }, [width, h, onDark, tagline]);
  return url ? <img src={url} width={width} height={h} alt={siteConfig.company.name} /> : <b>{siteConfig.company.name}</b>;
}

export function Loader() {
  const ready = useGame((s) => s.ready);
  const label = useGame((s) => s.loadLabel);
  const p = useGame((s) => s.loadProgress);
  if (ready) return null;
  return (
    <div className="loader" role="status" aria-live="polite">
      <LogoImg width={240} onDark tagline />
      <div className="loader-bar">
        <i style={{ width: `${Math.round(Math.max(0.06, p) * 100)}%` }} />
      </div>
      <span>{label}</span>
    </div>
  );
}
