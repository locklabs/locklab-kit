import React, { useState, useEffect, useCallback } from 'react';
import { CheckCircle2, Play } from 'lucide-react';

export function DatabaseTab({ adminFetch, setActionStatus }) {
  const [status, setStatus] = useState(null);

  const load = useCallback(async () => {
    try {
      setStatus(await adminFetch('/api/admin/database'));
    } catch (err) {
      setActionStatus(err.message, 'error');
    }
  }, [adminFetch, setActionStatus]);

  useEffect(() => { load(); }, [load]);

  const handleUpgrade = async () => {
    try {
      const res = await adminFetch('/api/admin/database/upgrade', { method: 'POST', body: '{}' });
      setActionStatus(res.message);
      await load();
    } catch (err) {
      setActionStatus(err.message, 'error');
    }
  };

  if (!status) return <p className="text-sm text-slate-600 dark:text-slate-400">Checking database status...</p>;

  return (
    <div className="space-y-4">
      <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs space-y-1">
          <p>Dialect: <strong className="uppercase font-mono">{status.dialect}</strong> · Latency: <strong className="font-mono">{status.pingMs} ms</strong></p>
          <p>Current Migration: <strong className="font-mono">{status.currentVersion}</strong></p>
        </div>
        {status.canUpgrade && (
          <button type="button" onClick={handleUpgrade} className="min-h-[44px] px-4 rounded-xl btn-accent text-xs font-semibold inline-flex items-center gap-1.5">
            <Play className="w-4 h-4" aria-hidden="true" />
            <span>Apply {status.totalPending} Pending Migration(s)</span>
          </button>
        )}
      </div>

      <div className="space-y-2">
        <h3 className="text-xs font-bold uppercase tracking-wider text-accent">Applied Migrations ({status.executed?.length || 0})</h3>
        {(status.executed || []).map(m => (
          <div key={m.name} className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center gap-2.5 text-xs">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-mono font-semibold">{m.name}</p>
              <p className="text-slate-600 dark:text-slate-400">{m.title}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default DatabaseTab;
