import React from 'react';
import { RefreshCw } from 'lucide-react';

const ACTION_VARIANT_CLASSES = {
  primary: 'min-h-[44px] px-4 rounded-xl btn-accent text-xs font-semibold inline-flex items-center gap-2 transition disabled:opacity-50',
  danger: 'min-h-[44px] px-4 rounded-xl border border-rose-500/40 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-500/10 inline-flex items-center gap-2 transition disabled:opacity-50',
  secondary: 'min-h-[44px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-200/70 dark:hover:bg-slate-800 inline-flex items-center gap-2 transition disabled:opacity-50'
};

/**
 * Shared KPI telemetry grid, runtime info strip, and action toolbar for admin overview panels.
 */
export function LockLabAdminOverview({
  metrics = [],
  runtime = null,
  actions = [],
  onRefresh = null,
  refreshing = false,
  children = null
}) {
  const versionText = runtime?.version !== undefined && runtime?.version !== null
    ? `v${String(runtime.version).replace(/^v/, '')}${runtime.gitCommit ? ` (${String(runtime.gitCommit).slice(0, 7)})` : ''}`
    : null;

  return (
    <div data-locklab-zone="admin-overview" className="space-y-6">
      {metrics.length > 0 && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {metrics.map(item => {
            const Icon = item.icon;
            return (
              <div
                key={item.label}
                className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 space-y-1"
              >
                <div className="flex items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
                  <span className="font-semibold">{item.label}</span>
                  {Icon && <Icon className="w-4 h-4 text-accent shrink-0" aria-hidden="true" />}
                </div>
                <p className={`text-xl font-extrabold text-slate-900 dark:text-white font-mono ${item.valueClassName || ''}`}>
                  {item.value}
                </p>
              </div>
            );
          })}
        </div>
      )}

      {runtime && (
        <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
          <div>
            <span className="text-slate-600 dark:text-slate-400 block">Version</span>
            <strong className="font-mono text-slate-900 dark:text-white">{versionText || '—'}</strong>
          </div>
          <div>
            <span className="text-slate-600 dark:text-slate-400 block">Runtime</span>
            <strong className="font-mono text-slate-900 dark:text-white">{runtime.nodeVersion || '—'}</strong>
          </div>
          <div>
            <span className="text-slate-600 dark:text-slate-400 block">Database</span>
            <strong className="font-mono uppercase text-slate-900 dark:text-white">{runtime.dialect || '—'}</strong>
          </div>
          <div>
            <span className="text-slate-600 dark:text-slate-400 block">Memory / Uptime</span>
            <strong className="font-mono text-slate-900 dark:text-white">
              {runtime.memoryRssMb !== undefined && runtime.memoryRssMb !== null ? `${runtime.memoryRssMb} MB` : '—'}
              {runtime.uptimeSeconds !== undefined && runtime.uptimeSeconds !== null ? ` · ${runtime.uptimeSeconds}s` : ''}
            </strong>
          </div>
        </div>
      )}

      {(onRefresh || actions.length > 0) && (
        <div className="flex flex-wrap items-center gap-2.5">
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={refreshing}
              className={ACTION_VARIANT_CLASSES.secondary}
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>Refresh</span>
            </button>
          )}
          {actions.map(action => {
            const Icon = action.icon;
            const cls = ACTION_VARIANT_CLASSES[action.variant] || ACTION_VARIANT_CLASSES.secondary;
            if (action.href) {
              return (
                <a
                  key={action.id || action.label}
                  href={action.href}
                  target={action.target || '_blank'}
                  rel={action.rel || 'noopener noreferrer'}
                  className={cls}
                >
                  {Icon && <Icon className="w-4 h-4" aria-hidden="true" />}
                  <span>{action.label}</span>
                </a>
              );
            }
            return (
              <button
                key={action.id || action.label}
                type="button"
                onClick={action.onClick}
                disabled={Boolean(action.disabled)}
                className={cls}
              >
                {Icon && <Icon className="w-4 h-4" aria-hidden="true" />}
                <span>{action.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {children}
    </div>
  );
}

export default LockLabAdminOverview;
