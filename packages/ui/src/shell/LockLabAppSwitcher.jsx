import React, { useState, useEffect, useRef } from 'react';
import { LayoutGrid, ExternalLink, Lock, Check } from 'lucide-react';

const CACHE_TTL_MS = 60_000;

export function resolveAppsDirectoryUrl({ oidcIssuerUrl, appsEndpoint, hostname } = {}) {
  if (typeof appsEndpoint === 'string' && appsEndpoint.trim()) {
    return appsEndpoint.trim();
  }
  const host = String(hostname || (typeof window !== 'undefined' ? window.location.hostname : '')).toLowerCase();
  if (!host || host === 'localhost' || host === '127.0.0.1' || host === '[::1]') {
    return '';
  }
  if (typeof oidcIssuerUrl === 'string' && /^https:\/\//i.test(oidcIssuerUrl.trim())) {
    return `${oidcIssuerUrl.trim().replace(/\/+$/, '')}/api/apps`;
  }
  return '';
}

export function filterSwitcherApps(data) {
  if (!data || data.authenticated !== true || !Array.isArray(data.apps)) return [];
  return data.apps.filter(a => a && typeof a.url === 'string' && typeof a.name === 'string');
}

function readCachedApps(cacheKey) {
  if (typeof sessionStorage === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(cacheKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || Date.now() - Number(parsed.cachedAt || 0) > CACHE_TTL_MS) return null;
    return parsed.data;
  } catch {
    return null;
  }
}

function writeCachedApps(cacheKey, data) {
  if (typeof sessionStorage === 'undefined') return;
  try {
    sessionStorage.setItem(cacheKey, JSON.stringify({ cachedAt: Date.now(), data }));
  } catch {}
}

export function LockLabAppSwitcher({ oidcIssuerUrl, appsEndpoint, user, currentHost }) {
  const [apps, setApps] = useState([]);
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  const resolvedHost = String(
    currentHost || (typeof window !== 'undefined' ? window.location.hostname : '')
  ).toLowerCase();
  const directoryUrl = resolveAppsDirectoryUrl({ oidcIssuerUrl, appsEndpoint, hostname: resolvedHost });
  const userKey = user?.id ? String(user.id) : 'anon';
  const cacheKey = `locklab_apps_${userKey}_${directoryUrl}`;

  useEffect(() => {
    if (!directoryUrl || !user?.authenticated) {
      setApps([]);
      return undefined;
    }

    const cached = readCachedApps(cacheKey);
    if (cached) {
      setApps(filterSwitcherApps(cached));
      return undefined;
    }

    let cancelled = false;
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;

    fetch(directoryUrl, {
      credentials: 'include',
      signal: ctrl?.signal
    })
      .then(res => (res.ok ? res.json() : null))
      .then(data => {
        if (cancelled) return;
        if (data && data.authenticated === true) {
          writeCachedApps(cacheKey, data);
          setApps(filterSwitcherApps(data));
        } else {
          setApps([]);
        }
      })
      .catch(() => {
        if (!cancelled) setApps([]);
      });

    return () => {
      cancelled = true;
      ctrl?.abort();
    };
  }, [directoryUrl, user?.authenticated, cacheKey]);

  useEffect(() => {
    if (!open || typeof window === 'undefined') return undefined;
    const onPointerDown = e => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const onKeyDown = e => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  // Stay completely hidden when user only has access to 0-1 apps or claims are unverified
  if (apps.length <= 1) return null;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen(v => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="Switch LockLab application"
        className="touch-target rounded-xl text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition"
      >
        <LayoutGrid className="w-4 h-4" aria-hidden="true" />
      </button>

      {open && (
        <div
          className="absolute left-0 mt-2 w-72 sm:w-80 max-w-[calc(100vw-2rem)] surface-card border border-slate-200 dark:border-slate-800 shadow-2xl p-2 z-50 space-y-1"
        >
          <div className="px-2.5 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
            LockLab Apps ({apps.length})
          </div>
          <div role="menu" aria-label="Authorized LockLab applications" className="space-y-1">
            {apps.map(app => {
              const isCurrent = resolvedHost && app.host?.toLowerCase() === resolvedHost;
              return (
                <a
                  key={app.host || app.url}
                  href={app.url}
                  role="menuitem"
                  onClick={() => setOpen(false)}
                  className={`min-h-[44px] px-2.5 py-2 rounded-xl flex items-start gap-2.5 transition ${
                    isCurrent
                      ? 'badge-accent'
                      : 'hover:bg-slate-100/90 dark:hover:bg-slate-800/80 text-slate-800 dark:text-slate-100'
                  }`}
                >
                  <span
                    className="locklab-circle w-3 h-3 mt-1 shrink-0 border border-black/15"
                    style={{ backgroundColor: app.color || '#5865F2' }}
                    aria-hidden="true"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold truncate">{app.name}</span>
                      {app.exposure === 'internal' && (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                          <Lock className="w-2.5 h-2.5" aria-hidden="true" />
                          <span>Internal</span>
                        </span>
                      )}
                      {isCurrent && (
                        <span className="ml-auto inline-flex items-center gap-0.5 text-[10px] font-bold">
                          <Check className="w-3 h-3" aria-hidden="true" />
                          <span>Current</span>
                        </span>
                      )}
                      {!isCurrent && (
                        <ExternalLink className="w-3 h-3 ml-auto opacity-60 shrink-0" aria-hidden="true" />
                      )}
                    </div>
                    {app.description && (
                      <p className="text-[11px] opacity-80 truncate mt-0.5">{app.description}</p>
                    )}
                  </div>
                </a>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export default LockLabAppSwitcher;
