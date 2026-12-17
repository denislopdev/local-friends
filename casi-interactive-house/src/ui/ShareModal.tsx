import { useEffect, useMemo, useState } from 'react';
import { siteConfig } from '../config/site.config';
import { track } from '../core/events';
import { APPLIANCE_IDS } from '../core/appliances';
import { isBroken, useGame } from '../core/store';
import { buildShareUrl } from '../deeplink';
import { Modal } from './Modal';
import { Icon } from './icons';
import { pickCaption, renderShareCard } from './shareCard';

type Result = { url: string; blob: Blob | null } | null;

export function ShareModal() {
  const [caption] = useState(pickCaption);
  const [img, setImg] = useState<Result>(null);
  const [failed, setFailed] = useState(false);
  const brokenCount = useGame((s) => APPLIANCE_IDS.filter((id) => isBroken(s.appl[id].state)).length);
  const link = useMemo(() => buildShareUrl(), []);
  const challengeLink = useMemo(() => buildShareUrl({ challenge: String(brokenCount) }), [brokenCount]);
  const text = `${caption} ${siteConfig.company.slogan}`;
  const canNative = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  useEffect(() => {
    let revoke = '';
    const id = requestAnimationFrame(() => {
      const card = renderShareCard(caption);
      if (!card) {
        setFailed(true);
        return;
      }
      card.toBlob((blob) => {
        if (!blob) {
          setFailed(true);
          return;
        }
        revoke = URL.createObjectURL(blob);
        setImg({ url: revoke, blob });
      }, 'image/png');
    });
    return () => {
      cancelAnimationFrame(id);
      if (revoke) URL.revokeObjectURL(revoke);
    };
  }, [caption]);

  const toast = useGame.getState().toast;
  const done = (channel: string) => track('share', { channel, caption });

  const download = () => {
    if (!img) return;
    const a = document.createElement('a');
    a.href = img.url;
    a.download = 'casi-interactive-house.png';
    document.body.appendChild(a);
    a.click();
    a.remove();
    done('download');
    toast('Share card saved as PNG.', 'good');
  };

  const copyLink = async (url = link, label = 'Link copied.') => {
    try {
      await navigator.clipboard.writeText(url);
      toast(label, 'good');
    } catch {
      window.prompt('Copy this link:', url);
    }
    done('copy_link');
  };

  const nativeShare = async (url = link, channel = 'native') => {
    try {
      const file = img?.blob ? new File([img.blob], 'casi-interactive-house.png', { type: 'image/png' }) : null;
      if (file && navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: caption, text, url });
      else await navigator.share({ title: caption, text, url });
      done(channel);
    } catch (e) {
      if (!(e instanceof DOMException && e.name === 'AbortError')) toast('Sharing is not available here - the link was copied instead.', 'info');
      if (!(e instanceof DOMException && e.name === 'AbortError')) copyLink(url);
    }
  };

  const open = (href: string, channel: string) => {
    window.open(href, '_blank', 'noopener,noreferrer,width=640,height=560');
    done(channel);
  };

  const challenge = () => {
    track('share', { channel: 'challenge', count: brokenCount });
    if (canNative) nativeShare(challengeLink, 'challenge');
    else copyLink(challengeLink, 'Challenge link copied - send it to a friend!');
  };

  return (
    <Modal title="Share your breakdown" onClose={() => useGame.setState({ modal: null })} wide testId="share-modal">
      <div className="share-preview">
        {img ? <img src={img.url} alt={`Share card: ${caption}`} data-testid="share-card" /> : <div className="share-wait">{failed ? 'Could not create the picture in this browser.' : 'Creating your card...'}</div>}
      </div>
      <p className="share-caption" data-testid="share-caption">
        {caption}
      </p>
      <div className="share-actions">
        <button type="button" className="btn-lg cta" onClick={download} disabled={!img} data-testid="share-download">
          <Icon name="download" size={18} /> Download PNG
        </button>
        <button type="button" className="btn-lg ghost" onClick={() => copyLink()} data-testid="share-copy">
          <Icon name="copy" size={18} /> Copy link
        </button>
        {canNative && (
          <button type="button" className="btn-lg ghost" onClick={() => nativeShare()}>
            <Icon name="share" size={18} /> Share...
          </button>
        )}
        <button type="button" className="btn-lg ghost" onClick={() => open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(link)}&quote=${encodeURIComponent(text)}`, 'facebook')}>
          <Icon name="facebook" size={18} /> Facebook
        </button>
        <button type="button" className="btn-lg ghost" onClick={() => open(`https://wa.me/?text=${encodeURIComponent(`${text} ${link}`)}`, 'whatsapp')}>
          <Icon name="whatsapp" size={18} /> WhatsApp
        </button>
        <button type="button" className="btn-lg good" onClick={challenge} data-testid="share-challenge">
          <Icon name="challenge" size={18} /> Challenge a Friend
        </button>
      </div>
      <p className="muted small">The link opens this exact breakdown for your friend.</p>
    </Modal>
  );
}
