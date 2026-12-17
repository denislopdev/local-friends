import { useEffect, useState } from 'react';
import { fetchGlobalStats, getLocalStats, resetLocalStats, statsApiConfigured, subscribeStats, type GlobalStats } from '../core/stats';
import { useGame } from '../core/store';
import { Modal } from './Modal';

const fmtNum = (n: number | null | undefined) => (n === null || n === undefined ? '\u2014' : n.toLocaleString('en-CA'));
const fmtDur = (s: number) => {
  const m = Math.floor(s / 60);
  return m > 0 ? `${m}m ${String(s % 60).padStart(2, '0')}s` : `${s}s`;
};

export function StatsModal() {
  const [local, setLocal] = useState(getLocalStats());
  const [global, setGlobal] = useState<GlobalStats | null>(null);
  const [gState, setGState] = useState<'idle' | 'loading' | 'ok' | 'error' | 'off'>(statsApiConfigured() ? 'loading' : 'off');
  useEffect(() => {
    const un = subscribeStats(() => setLocal(getLocalStats()));
    const iv = setInterval(() => setLocal(getLocalStats()), 1000);
    return () => {
      un();
      clearInterval(iv);
    };
  }, []);
  useEffect(() => {
    if (!statsApiConfigured()) return;
    let on = true;
    fetchGlobalStats().then((r) => {
      if (!on) return;
      if (r.ok && r.data) {
        setGlobal(r.data);
        setGState('ok');
      } else setGState('error');
    });
    return () => {
      on = false;
    };
  }, []);

  const connected = gState === 'ok' && global;
  const rows: Array<{ label: string; local: string; global: string }> = [
    { label: 'Online Visitors', local: '\u2014', global: connected ? fmtNum(global.onlineVisitors) : '\u2014' },
    { label: 'Total Visitors', local: fmtNum(local.visits), global: connected ? fmtNum(global.totalVisitors) : '\u2014' },
    { label: 'Interactive Sessions', local: fmtNum(local.interactiveSessions), global: connected ? fmtNum(global.interactiveSessions) : '\u2014' },
    { label: 'Appliances Broken', local: fmtNum(local.appliancesBroken), global: connected ? fmtNum(global.appliancesBroken) : '\u2014' },
    { label: 'Technicians Called', local: fmtNum(local.techniciansCalled), global: connected ? fmtNum(global.techniciansCalled) : '\u2014' },
    { label: 'Repairs Completed', local: fmtNum(local.repairsCompleted), global: connected ? fmtNum(global.repairsCompleted) : '\u2014' },
    { label: 'Shares', local: fmtNum(local.shares), global: connected ? fmtNum(global.shares) : '\u2014' },
    { label: 'Booking Requests', local: fmtNum(local.bookingRequests), global: connected ? fmtNum(global.bookingRequests) : '\u2014' },
    { label: 'Average Session Duration', local: fmtDur(local.avgSessionSeconds), global: connected && global.avgSessionSeconds !== null ? fmtDur(global.avgSessionSeconds) : '\u2014' },
  ];
  return (
    <Modal title="Statistics" onClose={() => useGame.setState({ modal: null })} testId="stats-modal">
      <p className="muted small">
        &ldquo;This device&rdquo; counts only what happened in this browser (saved locally). Global numbers come from the CASI statistics service.{' '}
        {gState === 'off' && <b data-testid="stats-not-connected">Global statistics are not connected yet.</b>}
        {gState === 'error' && <b data-testid="stats-error">The statistics service could not be reached.</b>}
        {gState === 'loading' && <b>Loading global numbers...</b>}
      </p>
      <table className="stats" data-testid="stats-table">
        <thead>
          <tr>
            <th>Metric</th>
            <th>This device</th>
            <th>Global</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.label}>
              <td>{r.label}</td>
              <td data-metric={r.label}>{r.local}</td>
              <td>{r.global}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="row">
        <button
          type="button"
          className="btn-lg ghost"
          onClick={() => {
            resetLocalStats();
            setLocal(getLocalStats());
          }}
        >
          Reset local counters
        </button>
      </div>
    </Modal>
  );
}
