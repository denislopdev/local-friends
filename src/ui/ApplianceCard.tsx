import { APPLIANCE_BY_ID } from '../core/appliances';
import { services, priceText } from '../config/services.config';
import { isBroken, useGame } from '../core/store';
import type { ApplianceState } from '../core/types';
import { actions } from '../sim/actions';
import { Icon } from './icons';

const STATE_LABEL: Record<ApplianceState, string> = {
  working: 'Working',
  inUse: 'In Use',
  broken: 'Broken',
  awaiting: 'Awaiting Technician',
  repairing: 'Under Repair',
  fixed: 'Fixed',
};

export function ApplianceCard() {
  const id = useGame((s) => s.selected);
  const rt = useGame((s) => (s.selected ? s.appl[s.selected] : null));
  if (!id || !rt) return null;
  const meta = APPLIANCE_BY_ID[id];
  const svc = services[meta.type];
  const broken = isBroken(rt.state);
  const canBreak = !broken;
  const text = broken ? meta.brokenText : meta.workingText;
  const price = svc.serviced ? `Diagnostic: ${priceText(svc.diagnosticFee)} · Repair from: ${priceText(svc.repairFrom)}` : null;
  return (
    <aside className={`card ${broken ? 'card--broken' : ''}`} data-testid="appliance-card" aria-label={`${meta.name} details`}>
      <button type="button" className="card-x" aria-label="Close" onClick={() => actions.select(null, false)}>
        <Icon name="close" size={18} />
      </button>
      <div className="card-head">
        <h2>{meta.name}</h2>
        <span className={`state state-${rt.state}`} data-testid="appliance-state">
          {STATE_LABEL[rt.state]}
        </span>
      </div>
      <p className="card-text">{text}</p>
      {rt.state === 'repairing' && (
        <div className="progress" aria-label="Repair progress">
          <i style={{ width: `${Math.round(rt.progress * 100)}%` }} />
        </div>
      )}
      <div className="card-real">
        <h3>Real repair</h3>
        <p>{svc.repairInfo}</p>
        {price ? (
          <p className="price">
            <b>Price:</b> {price}
          </p>
        ) : (
          <p className="price muted">Virtual only - CASI does not list this appliance as serviced.</p>
        )}
      </div>
      <div className="card-actions">
        <button type="button" className="btn-lg danger" disabled={!canBreak} onClick={() => actions.breakAppliance(id)}>
          <Icon name="hammer" size={18} /> Break It!
        </button>
        <button type="button" className="btn-lg good" onClick={() => actions.callTechnician()}>
          <Icon name="wrench" size={18} /> Call Virtual Technician
        </button>
        <button type="button" className="btn-lg cta" onClick={() => actions.bookingForAppliance(id)}>
          <Icon name="book" size={18} /> Book Real Technician
        </button>
        <button type="button" className="btn-lg ghost" onClick={() => useGame.setState({ modal: 'share' })}>
          <Icon name="share" size={18} /> Share
        </button>
      </div>
    </aside>
  );
}
