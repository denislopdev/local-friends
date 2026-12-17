import { siteConfig } from '../config/site.config';
import { servicesList } from '../config/services.config';
import { useGame } from '../core/store';
import { actions } from '../sim/actions';
import { ContactAlternatives } from './BookingModal';
import { LogoImg } from './Overlays';
import { Modal } from './Modal';
import { Icon } from './icons';

export function AboutModal() {
  const c = siteConfig;
  const { buyMeACoffeeUrl, creditText } = c.integrations;
  const social = Object.entries(c.social).filter(([, v]) => v) as Array<[string, string]>;
  return (
    <Modal title="About CASI Appliances" onClose={() => useGame.setState({ modal: null })} testId="about-modal">
      <LogoImg width={200} tagline />
      <p>{c.company.description}</p>
      <h3>Real repairs we handle</h3>
      <p>{servicesList.join(' \u00b7 ')}</p>
      <h3>Contact</h3>
      <ContactAlternatives />
      {c.contact.serviceAreas.length > 0 && <p>Service areas: {c.contact.serviceAreas.join(', ')}</p>}
      {c.contact.hours.length > 0 && <p>Hours: {c.contact.hours.join(' \u00b7 ')}</p>}
      {social.length > 0 && (
        <p>
          {social.map(([k, v]) => (
            <a key={k} href={v} target="_blank" rel="noopener noreferrer" style={{ marginRight: 12 }}>
              {k}
            </a>
          ))}
        </p>
      )}
      <div className="row">
        <button type="button" className="btn-lg cta" onClick={() => actions.openBooking({ source: 'about' })}>
          <Icon name="book" size={18} /> Book a Real Technician
        </button>
        {buyMeACoffeeUrl && (
          <a className="btn-lg ghost" href={buyMeACoffeeUrl} target="_blank" rel="noopener noreferrer">
            &#9749; Buy Me a Coffee
          </a>
        )}
      </div>
      <h3>Controls</h3>
      <p className="muted small">Drag to rotate, scroll or pinch to zoom, right-drag or two fingers to pan. Click an appliance for details. Keys: arrows/WASD pan, Q/E rotate, +/- zoom, 0 reset.</p>
      <p className="muted small">
        <a href="./privacy.html" target="_blank" rel="noopener">Privacy Policy</a> &middot; <a href="./terms.html" target="_blank" rel="noopener">Terms of Use</a>
      </p>
      <p className="muted small">{creditText}</p>
    </Modal>
  );
}
