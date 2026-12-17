import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { preloadCustomLogo } from './assets/logoCanvas';
import { preloadOverrides } from './assets/registry';
import { applyDeepLink } from './deeplink';
import { useGame } from './core/store';
import { AboutModal } from './ui/AboutModal';
import { ApplianceCard } from './ui/ApplianceCard';
import { BookingModal } from './ui/BookingModal';
import { Fallback } from './ui/Fallback';
import { CornerCredit, Dock, TopBar, useFullscreenFlag } from './ui/Hud';
import { ChallengeBanner, Loader, OfferBanner, Toasts } from './ui/Overlays';
import { ShareModal } from './ui/ShareModal';
import { StatsModal } from './ui/StatsModal';

const Scene = lazy(() => import('./scene/Scene'));

function Modals() {
  const modal = useGame((s) => s.modal);
  return (
    <>
      {modal === 'booking' && <BookingModal />}
      {modal === 'stats' && <StatsModal />}
      {modal === 'share' && <ShareModal />}
      {modal === 'about' && <AboutModal />}
    </>
  );
}

export default function App({ fallbackReason }: { fallbackReason?: string }) {
  const ready = useGame((s) => s.ready);
  const lost = useGame((s) => s.contextLost);
  const [assetsReady, setAssetsReady] = useState(false);
  const applied = useRef(false);
  useFullscreenFlag();

  useEffect(() => {
    if (fallbackReason) return;
    const set = useGame.getState().set;
    set({ loadProgress: 0.1, loadLabel: 'Preparing assets...' });
    Promise.all([preloadCustomLogo(), preloadOverrides((d, t) => set({ loadProgress: 0.1 + (0.3 * d) / Math.max(1, t) }))])
      .catch(() => undefined)
      .then(() => {
        set({ loadProgress: 0.5, loadLabel: 'Building the house...' });
        setAssetsReady(true);
      });
  }, [fallbackReason]);

  useEffect(() => {
    if (ready && !applied.current) {
      applied.current = true;
      applyDeepLink();
    }
  }, [ready]);

  if (fallbackReason) {
    return (
      <>
        <Fallback reason={fallbackReason} />
        <Modals />
        <Toasts />
      </>
    );
  }

  return (
    <div className="app">
      <div className="stage" data-testid="stage">
        {assetsReady && (
          <Suspense fallback={null}>
            <Scene />
          </Suspense>
        )}
      </div>
      {ready && (
        <>
          <TopBar />
          <ApplianceCard />
          <OfferBanner />
          <ChallengeBanner />
          <Dock />
          <CornerCredit />
        </>
      )}
      <Toasts />
      <Modals />
      <Loader />
      {lost && (
        <div className="loader" role="alert">
          <b>The 3D view stopped (graphics memory was reclaimed by the browser).</b>
          <button type="button" className="btn-lg cta" onClick={() => location.reload()}>
            Reload
          </button>
        </div>
      )}
    </div>
  );
}
