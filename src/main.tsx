import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { initAudio } from './audio';
import { detectQuality, webglSupported } from './core/quality';
import { startStats } from './core/stats';
import { track } from './core/events';
import { useGame } from './core/store';
import './ui/ui.css';

const params = new URLSearchParams(location.search);
let fallbackReason: string | undefined;
if (params.get('fallback') === '1') fallbackReason = 'Fallback view requested.';
else if (!webglSupported()) fallbackReason = 'Your browser or device could not start 3D graphics.';

useGame.setState({ quality: detectQuality(), webglOk: !fallbackReason });
startStats();
initAudio();
track('session_start', { fallback: !!fallbackReason });

if (params.has('debug')) {
  import('./debug').then((m) => m.installDebug());
}

document.getElementById('seo-content')?.setAttribute('aria-hidden', 'true');

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App fallbackReason={fallbackReason} />
  </StrictMode>,
);
