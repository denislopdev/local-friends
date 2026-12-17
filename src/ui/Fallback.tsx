import { siteConfig } from '../config/site.config';
import { services, priceText, type ApplianceType } from '../config/services.config';
import { actions } from '../sim/actions';
import { ContactAlternatives } from './BookingModal';
import { LogoImg } from './Overlays';
import { Icon } from './icons';

/** Shown when WebGL is unavailable (or ?fallback=1): services + booking still work. */
export function Fallback({ reason }: { reason: string }) {
  const list = (Object.keys(services) as ApplianceType[]).filter((k) => services[k].serviced);
  return (
    <main className="fallback" data-testid="fallback">
      <header>
        <LogoImg width={220} tagline />
      </header>
      <section className="fallback-hero">
        <h1>{siteConfig.company.slogan}</h1>
        <p className="notice info" role="status">
          {reason} The interactive 3D house needs WebGL, but you can still see what we repair and book a technician below.
        </p>
        <button type="button" className="btn-lg cta" onClick={() => actions.openBooking({ source: 'fallback' })} data-testid="fallback-book">
          <Icon name="book" size={18} /> Book a Real Technician
        </button>
      </section>
      <section>
        <h2>Appliances we repair</h2>
        <ul className="fallback-services">
          {list.map((k) => (
            <li key={k}>
              <h3>{services[k].label}</h3>
              <p>{services[k].repairInfo}</p>
              <p className="price">
                <b>Diagnostic:</b> {priceText(services[k].diagnosticFee)} &middot; <b>Repair from:</b> {priceText(services[k].repairFrom)}
              </p>
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h2>Contact</h2>
        <ContactAlternatives />
      </section>
      <footer>
        <p className="muted small">
          {siteConfig.integrations.creditText} &middot; <a href="./privacy.html">Privacy</a> &middot; <a href="./terms.html">Terms</a>
        </p>
      </footer>
    </main>
  );
}
