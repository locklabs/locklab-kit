import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Download, Trash2, RefreshCw, Pause, Play, ChevronRight, ChevronDown, Copy, Check, X } from 'lucide-react';

const LEVEL_BADGE_CLASSES = {
  fatal: 'bg-rose-600 text-white',
  err: 'bg-rose-500/20 text-rose-700 dark:text-rose-300',
  error: 'bg-rose-500/20 text-rose-700 dark:text-rose-300',
  warn: 'bg-amber-500/20 text-amber-800 dark:text-amber-300',
  alert: 'bg-purple-500/20 text-purple-800 dark:text-purple-300',
  debug: 'bg-slate-500/20 text-slate-700 dark:text-slate-300'
};

export function LiveLogsTab({ socket, adminFetch, setActionStatus }) {
  const [logs, setLogs] = useState([]);
  const [source, setSource] = useState('live');
  const [paused, setPaused] = useState(false);
  const [bufferedCount, setBufferedCount] = useState(0);
  const [level, setLevel] = useState('all');
  const [moduleFilter, setModuleFilter] = useState('');
  const [requestIdFilter, setRequestIdFilter] = useState('');
  const [search, setSearch] = useState('');
  const [expandedIds, setExpandedIds] = useState(() => new Set());
  const [copiedId, setCopiedId] = useState('');

  const pausedRef = useRef(paused);
  const queuedRef = useRef([]);
  const filterRef = useRef({ source, level, moduleFilter, requestIdFilter, search });
  pausedRef.current = paused;
  filterRef.current = { source, level, moduleFilter, requestIdFilter, search };

  const matchesActiveFilters = useCallback((entry, f) => {
    if (f.level && f.level !== 'all') {
      const eLvl = String(entry?.level || '').toLowerCase();
      if (f.level === 'error' || f.level === 'err') {
        if (eLvl !== 'error' && eLvl !== 'err') return false;
      } else if (eLvl !== f.level) {
        return false;
      }
    }
    if (f.moduleFilter.trim() && String(entry?.module || '').toLowerCase() !== f.moduleFilter.trim().toLowerCase()) {
      return false;
    }
    if (f.requestIdFilter.trim() && entry?.requestId !== f.requestIdFilter.trim()) {
      return false;
    }
    const q = f.search.trim().toLowerCase();
    if (q) {
      const hay = `${entry?.module || ''} ${entry?.action || ''} ${entry?.message || ''} ${entry?.actor || ''} ${entry?.nickname || ''} ${entry?.userId || ''} ${entry?.requestId || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  }, []);

  const load = useCallback(async () => {
    try {
      const params = new URLSearchParams({
        source,
        level,
        search,
        limit: '150',
        ...(moduleFilter.trim() ? { module: moduleFilter.trim() } : {}),
        ...(requestIdFilter.trim() ? { requestId: requestIdFilter.trim() } : {})
      });
      const data = await adminFetch(`/api/admin/logs?${params}`);
      setLogs(data.logs || []);
    } catch (err) {
      setActionStatus(err.message, 'error');
    }
  }, [adminFetch, source, level, moduleFilter, requestIdFilter, search, setActionStatus]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!socket) return undefined;
    socket.emit('admin:logs:join');
    socket.emit('subscribe_admin_logs');

    const onLog = entry => {
      const f = filterRef.current;
      if (f.source !== 'live') return;
      if (!matchesActiveFilters(entry, f)) return;

      if (pausedRef.current) {
        queuedRef.current = [entry, ...queuedRef.current].slice(0, 200);
        setBufferedCount(queuedRef.current.length);
        return;
      }
      setLogs(prev => [entry, ...prev].slice(0, 250));
    };

    socket.on('log_event', onLog);
    return () => {
      socket.emit('admin:logs:leave');
      socket.emit('unsubscribe_admin_logs');
      socket.off('log_event', onLog);
    };
  }, [socket, matchesActiveFilters]);

  const togglePause = () => {
    if (paused) {
      const pending = queuedRef.current;
      queuedRef.current = [];
      setBufferedCount(0);
      setPaused(false);
      if (pending.length) {
        setLogs(prev => [...pending, ...prev].slice(0, 250));
      }
    } else {
      setPaused(true);
    }
  };

  const handleClear = async () => {
    try {
      await adminFetch('/api/admin/logs', { method: 'DELETE' });
      queuedRef.current = [];
      setBufferedCount(0);
      setLogs([]);
      setActionStatus('Cleared in-memory audit log buffer.');
    } catch (err) {
      setActionStatus(err.message, 'error');
    }
  };

  const toggleExpand = id => {
    setExpandedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const copyEntryJson = async entry => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(JSON.stringify(entry, null, 2));
        setCopiedId(entry.id);
        setTimeout(() => setCopiedId(''), 1500);
      }
    } catch {}
  };

  const exportQuery = new URLSearchParams({
    source,
    level,
    search,
    limit: '500',
    ...(moduleFilter.trim() ? { module: moduleFilter.trim() } : {}),
    ...(requestIdFilter.trim() ? { requestId: requestIdFilter.trim() } : {})
  }).toString();

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1" role="group" aria-label="Log stream source">
          <button
            type="button"
            aria-pressed={source === 'live'}
            onClick={() => setSource('live')}
            className={`min-h-[44px] px-3.5 rounded-xl text-xs font-semibold border transition ${
              source === 'live' ? 'btn-accent' : 'border-slate-300 dark:border-slate-700'
            }`}
          >
            Live Tail
          </button>
          <button
            type="button"
            aria-pressed={source === 'audit'}
            onClick={() => setSource('audit')}
            className={`min-h-[44px] px-3.5 rounded-xl text-xs font-semibold border transition ${
              source === 'audit' ? 'btn-accent' : 'border-slate-300 dark:border-slate-700'
            }`}
          >
            Persisted Audit
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {source === 'live' && (
            <button
              type="button"
              onClick={togglePause}
              className="min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5"
            >
              {paused ? <Play className="w-3.5 h-3.5" aria-hidden="true" /> : <Pause className="w-3.5 h-3.5" aria-hidden="true" />}
              <span>{paused ? `Resume${bufferedCount ? ` (+${bufferedCount})` : ''}` : 'Pause'}</span>
            </button>
          )}
          <a
            href={`/api/admin/logs?${exportQuery}&format=ndjson`}
            className="min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>NDJSON</span>
          </a>
          <a
            href={`/api/admin/logs?${exportQuery}&format=csv`}
            className="min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>CSV</span>
          </a>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label="Filter log severity"
          value={level}
          onChange={e => setLevel(e.target.value)}
          className="min-h-[44px] px-3 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-semibold"
        >
          <option value="all">All Levels</option>
          <option value="debug">Debug</option>
          <option value="info">Info</option>
          <option value="warn">Warn</option>
          <option value="alert">Alert</option>
          <option value="error">Error</option>
          <option value="fatal">Fatal</option>
        </select>

        <input
          type="text"
          value={moduleFilter}
          onChange={e => setModuleFilter(e.target.value)}
          placeholder="Module (e.g. http, auth)"
          aria-label="Filter by module"
          className="w-40 min-h-[44px] px-3 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs"
        />

        <input
          type="search"
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Search actor, action, requestId, or message..."
          aria-label="Search audit logs"
          className="flex-1 min-w-[180px] min-h-[44px] px-3 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs"
        />

        <button type="button" onClick={load} aria-label="Refresh logs" className="touch-target rounded-xl border border-slate-300 dark:border-slate-700">
          <RefreshCw className="w-4 h-4" aria-hidden="true" />
        </button>

        {source === 'live' && (
          <button type="button" onClick={handleClear} aria-label="Clear logs" className="touch-target rounded-xl border border-rose-500/40 text-rose-700 dark:text-rose-400">
            <Trash2 className="w-4 h-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {requestIdFilter && (
        <div className="flex items-center gap-2 text-xs">
          <span className="text-slate-600 dark:text-slate-400">Filtered to request trace:</span>
          <span className="pl-3 pr-1 py-0.5 rounded-full badge-accent font-mono inline-flex items-center gap-1">
            <span>{requestIdFilter}</span>
            <button
              type="button"
              onClick={() => setRequestIdFilter('')}
              aria-label="Clear requestId filter"
              className="touch-target min-w-[44px] min-h-[44px] rounded-full hover:bg-black/10 inline-flex items-center justify-center"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </span>
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-200 dark:divide-slate-800 max-h-[55vh] overflow-y-auto font-mono text-xs">
        {logs.length === 0 && <p className="p-4 text-slate-600 dark:text-slate-400">No audit logs matching filters.</p>}
        {logs.map(entry => {
          const isExpanded = expandedIds.has(entry.id);
          const hasPayload = Boolean(entry.details || entry.http || entry.err);
          return (
            <div key={entry.id} className="p-3 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => toggleExpand(entry.id)}
                  aria-expanded={isExpanded}
                  aria-label={`Inspect log ${entry.id}`}
                  className="touch-target min-w-[44px] min-h-[44px] rounded-lg hover:bg-slate-200/70 dark:hover:bg-slate-800 inline-flex items-center justify-center shrink-0"
                >
                  {isExpanded ? <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" /> : <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />}
                </button>
                <span className="text-slate-600 dark:text-slate-400">{String(entry.timestamp || '').slice(11, 23)}</span>
                <span className={`px-1.5 py-0.5 rounded uppercase font-bold ${LEVEL_BADGE_CLASSES[entry.level] || 'badge-accent'}`}>
                  {entry.level}
                </span>
                {entry.module && (
                  <span className="px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                    {entry.module}
                  </span>
                )}
                <span className="font-semibold">{entry.action}</span>
                {entry.actor && <span className="text-slate-600 dark:text-slate-400">[{entry.actor}]</span>}
                {entry.requestId && (
                  <button
                    type="button"
                    onClick={() => setRequestIdFilter(entry.requestId)}
                    title="Filter logs by this requestId"
                    className="min-w-[44px] min-h-[44px] px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 text-[10px] text-slate-600 dark:text-slate-300 hover:border-accent inline-flex items-center justify-center"
                  >
                    req:{entry.requestId.slice(0, 12)}
                  </button>
                )}
                <span className="text-slate-800 dark:text-slate-200 break-words">{entry.message}</span>
              </div>

              {isExpanded && (
                <div className="ml-8 p-3 rounded-xl bg-slate-100/90 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                      {hasPayload ? 'Structured Event Payload' : 'Event Envelope'}
                    </span>
                    <button
                      type="button"
                      onClick={() => copyEntryJson(entry)}
                      className="min-w-[44px] min-h-[44px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-[11px] font-semibold inline-flex items-center justify-center gap-1"
                    >
                      {copiedId === entry.id ? <Check className="w-3 h-3" aria-hidden="true" /> : <Copy className="w-3 h-3" aria-hidden="true" />}
                      <span>{copiedId === entry.id ? 'Copied' : 'Copy JSON'}</span>
                    </button>
                  </div>
                  <pre className="text-[11px] overflow-x-auto whitespace-pre-wrap break-all text-slate-800 dark:text-slate-200">
                    {JSON.stringify(entry, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default LiveLogsTab;
