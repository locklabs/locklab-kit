import React from 'react';
import { Cloud, CloudOff, RefreshCw } from 'lucide-react';

export function SyncStatusPill({ syncState }) {
  if (!syncState) return null;
  const { status = 'synced', pendingCount = 0 } = syncState;
  if (status === 'synced' && pendingCount === 0) return null;

  const isOffline = status === 'offline' || status === 'offline_pending';
  return (
    <div
      role="status"
      aria-live="polite"
      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border ${
        isOffline
          ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/40'
          : 'badge-accent'
      }`}
    >
      {isOffline ? (
        <CloudOff className="w-3.5 h-3.5" aria-hidden="true" />
      ) : status === 'syncing' ? (
        <RefreshCw className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
      ) : (
        <Cloud className="w-3.5 h-3.5" aria-hidden="true" />
      )}
      <span>
        {isOffline
          ? pendingCount > 0 ? `Offline (${pendingCount} queued)` : 'Offline'
          : `Syncing (${pendingCount})`}
      </span>
    </div>
  );
}

export default SyncStatusPill;
