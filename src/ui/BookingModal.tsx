import { useMemo, useState } from 'react';
import { siteConfig } from '../config/site.config';
import { services, type ApplianceType } from '../config/services.config';
import { track } from '../core/events';
import { useGame } from '../core/store';
import { Modal } from './Modal';
import { Icon } from './icons';

const POSTAL = /^[A-Za-z]\d[A-Za-z][ -]?\d[A-Za-z]\d$/;
const MAX_PHOTOS = 3;
const MAX_MB = 6;

type Status = { kind: 'idle' } | { kind: 'sending' } | { kind: 'sent' } | { kind: 'unconfigured' } | { kind: 'error'; message: string };

interface Form {
  name: string;
  phone: string;
  email: string;
  city: string;
  postalCode: string;
  applianceType: string;
  brand: string;
  model: string;
  problem: string;
  preferredDate: string;
}

const OTHER = 'Other appliance';

export function ContactAlternatives() {
  const c = siteConfig.contact;
  const items: Array<{ icon: string; label: string; href: string }> = [];
  if (c.phone) items.push({ icon: 'phone', label: c.phone, href: `tel:${c.phone.replace(/[^+\d]/g, '')}` });
  if (c.email) items.push({ icon: 'mail', label: c.email, href: `mailto:${c.email}` });
  if (!items.length) {
    return <p className="muted">CASI contact details have not been published on this site yet.</p>;
  }
  return (
    <ul className="contact-list">
      {items.map((i) => (
        <li key={i.href}>
          <Icon name={i.icon} size={18} /> <a href={i.href}>{i.label}</a>
        </li>
      ))}
    </ul>
  );
}

export function BookingModal() {
  const prefill = useGame((s) => s.bookingPrefill);
  const close = () => useGame.setState({ modal: null });
  const types = useMemo(() => {
    const list = (Object.keys(services) as ApplianceType[]).filter((k) => services[k].serviced).map((k) => services[k].label);
    return [...list, OTHER];
  }, []);
  const initialType = prefill.applianceType && types.includes(prefill.applianceType) ? prefill.applianceType : prefill.applianceType ? OTHER : '';
  const [f, setF] = useState<Form>({
    name: '',
    phone: '',
    email: '',
    city: '',
    postalCode: '',
    applianceType: initialType,
    brand: '',
    model: '',
    problem: prefill.problem ?? '',
    preferredDate: '',
  });
  const [photos, setPhotos] = useState<File[]>([]);
  const [errors, setErrors] = useState<Partial<Record<keyof Form | 'photos', string>>>({});
  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  const upd = (k: keyof Form) => (e: { target: { value: string } }) => setF((p) => ({ ...p, [k]: e.target.value }));

  const validate = () => {
    const e: typeof errors = {};
    if (f.name.trim().length < 2) e.name = 'Please enter your name.';
    if (f.phone.replace(/\D/g, '').length < 10) e.phone = 'Please enter a phone number with area code.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email.trim())) e.email = 'Please enter a valid email address.';
    if (f.city.trim().length < 2) e.city = 'Please enter your city.';
    if (!POSTAL.test(f.postalCode.trim())) e.postalCode = 'Use a Canadian postal code, e.g. T2P 1A1.';
    if (!f.applianceType) e.applianceType = 'Please choose the appliance type.';
    if (f.problem.trim().length < 5) e.problem = 'Please describe the problem briefly.';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const onPhotos = (files: FileList | null) => {
    if (!files) return;
    const next = [...photos];
    let err = '';
    for (const file of Array.from(files)) {
      if (!file.type.startsWith('image/')) err = 'Only image files can be attached.';
      else if (file.size > MAX_MB * 1024 * 1024) err = `Each photo must be under ${MAX_MB} MB.`;
      else if (next.length >= MAX_PHOTOS) err = `Up to ${MAX_PHOTOS} photos.`;
      else next.push(file);
    }
    setPhotos(next);
    setErrors((p) => ({ ...p, photos: err || undefined }));
  };

  const summary = () =>
    [
      `Name: ${f.name}`,
      `Phone: ${f.phone}`,
      `Email: ${f.email}`,
      `City: ${f.city}`,
      `Postal code: ${f.postalCode}`,
      `Appliance: ${f.applianceType}`,
      `Brand: ${f.brand || '-'}`,
      `Model: ${f.model || '-'}`,
      `Problem: ${f.problem}`,
      `Preferred date: ${f.preferredDate || '-'}`,
    ].join('\n');

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!validate()) return;
    const url = siteConfig.integrations.bookingWebhookUrl;
    if (!url) {
      track('booking_not_configured', { applianceType: f.applianceType });
      setStatus({ kind: 'unconfigured' });
      return;
    }
    setStatus({ kind: 'sending' });
    try {
      const body = new FormData();
      (Object.keys(f) as Array<keyof Form>).forEach((k) => body.append(k, f[k]));
      body.append('source', prefill.source ?? 'website');
      body.append('page', location.href);
      photos.forEach((p, i) => body.append(`photo${i + 1}`, p, p.name));
      const ctl = new AbortController();
      const timer = setTimeout(() => ctl.abort(), 20000);
      const res = await fetch(url, { method: 'POST', body, signal: ctl.signal });
      clearTimeout(timer);
      if (!res.ok) throw new Error(`The booking service answered with an error (${res.status}).`);
      track('booking_submitted', { applianceType: f.applianceType, hasPhotos: photos.length });
      setStatus({ kind: 'sent' });
    } catch (e) {
      const msg = e instanceof Error && e.name === 'AbortError' ? 'The booking service did not answer in time.' : e instanceof Error ? e.message : 'Network error.';
      setStatus({ kind: 'error', message: msg });
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(summary());
      useGame.getState().toast('Request details copied.', 'good');
    } catch {
      useGame.getState().toast('Could not copy automatically - select the text and copy it.', 'info');
    }
  };

  if (status.kind === 'sent') {
    return (
      <Modal title="Request sent" onClose={close} testId="booking-modal">
        <div className="notice good" data-testid="booking-sent">
          <Icon name="check" size={22} /> <b>Thank you, {f.name.split(' ')[0]}!</b>
          <p>Your request was sent to CASI. We will contact you by phone or email to confirm the visit.</p>
        </div>
        <button type="button" className="btn-lg cta" onClick={close}>
          Close
        </button>
      </Modal>
    );
  }

  if (status.kind === 'unconfigured') {
    return (
      <Modal title="Online booking is not connected yet" onClose={close} testId="booking-modal">
        <div className="notice warn" data-testid="booking-unconfigured">
          <p>
            <b>Your request was NOT sent.</b> This demo site does not have its booking service connected yet, so nothing was submitted anywhere.
          </p>
          <p>Please reach CASI directly:</p>
          <ContactAlternatives />
        </div>
        <details>
          <summary>Your details (copy them into a message)</summary>
          <pre className="summary">{summary()}</pre>
        </details>
        <div className="row">
          <button type="button" className="btn-lg ghost" onClick={copy}>
            <Icon name="copy" size={18} /> Copy my request
          </button>
          <button type="button" className="btn-lg ghost" onClick={() => setStatus({ kind: 'idle' })}>
            Back to the form
          </button>
        </div>
      </Modal>
    );
  }

  const field = (k: keyof Form, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className={`field ${errors[k] ? 'has-error' : ''}`}>
      <span>{label}</span>
      <input value={f[k]} onChange={upd(k)} {...props} aria-invalid={!!errors[k]} name={k} />
      {errors[k] && <em role="alert">{errors[k]}</em>}
    </label>
  );

  return (
    <Modal title="Book a Real Technician" onClose={close} wide testId="booking-modal">
      <form onSubmit={submit} noValidate className="form" data-testid="booking-form">
        {!siteConfig.integrations.bookingWebhookUrl && (
          <p className="notice info small" data-testid="booking-demo-note">
            Heads up: online booking is not connected on this site yet. You can fill in the form, but it will show CASI's direct contact details instead of sending it.
          </p>
        )}
        {prefill.source === 'after-repair' && <p className="muted">The virtual technician fixed everything - now book a real one for your actual appliance.</p>}
        <div className="grid2">
          {field('name', 'Your name *', { autoComplete: 'name', required: true })}
          {field('phone', 'Phone *', { type: 'tel', autoComplete: 'tel', required: true, inputMode: 'tel' })}
          {field('email', 'Email *', { type: 'email', autoComplete: 'email', required: true })}
          {field('city', 'City *', { autoComplete: 'address-level2', required: true })}
          {field('postalCode', 'Postal code *', { autoComplete: 'postal-code', required: true, placeholder: 'T2P 1A1' })}
          <label className={`field ${errors.applianceType ? 'has-error' : ''}`}>
            <span>Appliance type *</span>
            <select value={f.applianceType} onChange={upd('applianceType')} name="applianceType" aria-invalid={!!errors.applianceType}>
              <option value="">Choose...</option>
              {types.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            {errors.applianceType && <em role="alert">{errors.applianceType}</em>}
          </label>
          {field('brand', 'Brand')}
          {field('model', 'Model number')}
        </div>
        <label className={`field ${errors.problem ? 'has-error' : ''}`}>
          <span>What is the problem? *</span>
          <textarea rows={3} value={f.problem} onChange={upd('problem')} name="problem" aria-invalid={!!errors.problem} />
          {errors.problem && <em role="alert">{errors.problem}</em>}
        </label>
        <div className="grid2">
          {field('preferredDate', 'Preferred date', { type: 'date' })}
          <label className={`field ${errors.photos ? 'has-error' : ''}`}>
            <span>Photos (optional, up to {MAX_PHOTOS})</span>
            <input type="file" accept="image/*" multiple onChange={(e) => onPhotos(e.target.files)} name="photos" />
            {photos.length > 0 && <small>{photos.map((p) => p.name).join(', ')}</small>}
            {errors.photos && <em role="alert">{errors.photos}</em>}
          </label>
        </div>
        {status.kind === 'error' && (
          <div className="notice warn" role="alert" data-testid="booking-error">
            <b>Could not send the request.</b> {status.message} Please try again, or contact CASI directly:
            <ContactAlternatives />
          </div>
        )}
        <p className="muted small">
          By sending this form you agree to be contacted about your request. See the <a href="./privacy.html" target="_blank" rel="noopener">Privacy Policy</a>.
        </p>
        <div className="row">
          <button type="submit" className="btn-lg cta" disabled={status.kind === 'sending'} data-testid="booking-submit">
            <Icon name="book" size={18} /> {status.kind === 'sending' ? 'Sending...' : 'Send request'}
          </button>
          <button type="button" className="btn-lg ghost" onClick={close}>
            Cancel
          </button>
        </div>
      </form>
    </Modal>
  );
}
