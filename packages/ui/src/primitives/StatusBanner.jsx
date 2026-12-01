import React from 'react';
import { X } from 'lucide-react';

export function StatusBanner({ status, variant = 'info', onDismiss, className = '' }) {
  if (!status) return null;
  const styles = variant === 'error'
    ? 'bg-rose-500/15 border-rose-500/40 text-rose-800 dark:text-rose-200'
    : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-800 dark:text-emerald-300';

  return (
    <div
      role={variant === 'error' ? 'alert' : 'status'}
      aria-live="polite"
      className={`px-4 py-2 border rounded-xl text-xs font-medium flex items-center justify-between gap-3 ${styles} ${className}`}
    >
      <span>{status}</span>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss status message"
          className="touch-target rounded-lg shrink-0"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

export default StatusBanner;
