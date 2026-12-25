import React, { useState, useCallback, useRef, useMemo } from 'react';
import { X, Shield, Terminal, Sliders, Database, Users, Server } from 'lucide-react';
import { useFocusTrap } from '../hooks/useFocusTrap.js';
import LiveLogsTab from './tabs/LiveLogsTab.jsx';
import SystemConfigTab from './tabs/SystemConfigTab.jsx';
import DatabaseTab from './tabs/DatabaseTab.jsx';
import UsersTab from './tabs/UsersTab.jsx';

const UNIVERSAL_IDS = new Set(['overview', 'users', 'settings', 'database', 'logs']);

export function normalizeAdminActionStatus(input, explicitTone = null) {
  if (!input) return null;
  if (input instanceof Error) {
    const msg = String(input.message || '').trim();
    return msg ? { message: msg, tone: 'error' } : null;
  }
  if (typeof input === 'object') {
    const msg = String(input.message ?? input.text ?? input.status ?? '').trim();
    if (!msg) return null;
    const rawTone = String(input.tone ?? input.variant ?? explicitTone ?? '').toLowerCase();
    return { message: msg, tone: rawTone === 'error' ? 'error' : 'success' };
  }
  const msg = String(input).trim();
  if (!msg) return null;
  const isErr = String(explicitTone || '').toLowerCase() === 'error' || /^error:/i.test(msg);
  return { message: msg, tone: isErr ? 'error' : 'success' };
}

export function LockLabAdminShell({
  isOpen = true,
  onClose,
  inline = true,
  initialTab,
  initialActionStatus = null,
  title = 'Administration Control Plane',
  titleId = 'locklab-admin-panel-title',
  subtitle = 'Runtime configuration, schema migrations, structured audit logs, and RBAC',
  overviewTab = null,
  appTabs = [],
  sharedTabs = { logs: true, settings: true, database: true, users: true },
  sharedTabOverrides = {},
  socket = null,
  currentUserId = null,
  adminFetch: customAdminFetch = null,
  usersTabProps = {}
}) {
  const { tabs, universalTabs, domainTabs } = useMemo(() => {
    const appTabMap = new Map();
    const extraTabs = [];
    for (const t of appTabs) {
      if (!t?.id) continue;
      if (UNIVERSAL_IDS.has(t.id)) {
        if (!appTabMap.has(t.id)) appTabMap.set(t.id, t);
      } else if (!extraTabs.some(x => x.id === t.id)) {
        extraTabs.push({ ...t, group: 'app' });
      }
    }

    const universal = [];

    const resolvedOverview = overviewTab
      ? typeof overviewTab === 'function'
        ? { id: 'overview', label: 'Overview', icon: Server, render: overviewTab }
        : { id: 'overview', label: 'Overview', icon: Server, ...overviewTab }
      : appTabMap.get('overview');

    if (resolvedOverview?.render) {
      universal.push({
        id: 'overview',
        label: 'Overview',
        icon: Server,
        group: 'universal',
        render: resolvedOverview.render
      });
    }

    if (sharedTabs?.users !== false || appTabMap.has('users') || sharedTabOverrides?.users) {
      const renderFn =
        sharedTabOverrides?.users ||
        appTabMap.get('users')?.render ||
        (ctx => (
          <UsersTab
            adminFetch={ctx.adminFetch}
            currentUserId={ctx.currentUserId}
            setActionStatus={ctx.setActionStatus}
            {...usersTabProps}
          />
        ));
      universal.push({ id: 'users', label: 'Users & RBAC', icon: Users, group: 'universal', render: renderFn });
    }

    if (sharedTabs?.settings !== false || appTabMap.has('settings') || sharedTabOverrides?.settings) {
      const renderFn =
        sharedTabOverrides?.settings ||
        appTabMap.get('settings')?.render ||
        (ctx => <SystemConfigTab adminFetch={ctx.adminFetch} setActionStatus={ctx.setActionStatus} />);
      universal.push({ id: 'settings', label: 'System Config', icon: Sliders, group: 'universal', render: renderFn });
    }

    if (sharedTabs?.database !== false || appTabMap.has('database') || sharedTabOverrides?.database) {
      const renderFn =
        sharedTabOverrides?.database ||
        appTabMap.get('database')?.render ||
        (ctx => <DatabaseTab adminFetch={ctx.adminFetch} setActionStatus={ctx.setActionStatus} />);
      universal.push({ id: 'database', label: 'Database', icon: Database, group: 'universal', render: renderFn });
    }

    if (sharedTabs?.logs !== false || appTabMap.has('logs') || sharedTabOverrides?.logs) {
      const renderFn =
        sharedTabOverrides?.logs ||
        appTabMap.get('logs')?.render ||
        (ctx => <LiveLogsTab socket={ctx.socket} adminFetch={ctx.adminFetch} setActionStatus={ctx.setActionStatus} />);
      universal.push({ id: 'logs', label: 'Live Logs', icon: Terminal, group: 'universal', render: renderFn });
    }

    return {
      tabs: [...universal, ...extraTabs],
      universalTabs: universal,
      domainTabs: extraTabs
    };
  }, [appTabs, overviewTab, sharedTabs, sharedTabOverrides, usersTabProps]);

  const [activeTab, setActiveTab] = useState(() => initialTab || tabs[0]?.id || 'logs');
  const [actionStatus, setActionStatusState] = useState(() => normalizeAdminActionStatus(initialActionStatus));
  const dialogRef = useRef(null);
  const tabRefs = useRef({});

  const setActionStatus = useCallback((input, explicitTone = null) => {
    setActionStatusState(normalizeAdminActionStatus(input, explicitTone));
  }, []);

  const setActionError = useCallback(input => {
    setActionStatusState(normalizeAdminActionStatus(input, 'error'));
  }, []);

  useFocusTrap({
    isActive: Boolean(isOpen && !inline),
    containerRef: dialogRef,
    onClose,
    closeOnEsc: Boolean(onClose && !inline)
  });

  const defaultAdminFetch = useCallback(async (endpoint, options = {}) => {
    const res = await fetch(endpoint, {
      ...options,
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {})
      }
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `Admin request failed (${res.status})`);
    return data;
  }, []);

  const adminFetch = customAdminFetch || defaultAdminFetch;

  if (!isOpen) return null;

  const currentTab = tabs.find(t => t.id === activeTab) || tabs[0];

  const onTabKeyDown = (e, idx) => {
    if (!tabs.length) return;
    let nextIdx = idx;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % tabs.length;
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + tabs.length) % tabs.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = tabs.length - 1;
    else return;

    e.preventDefault();
    const targetTab = tabs[nextIdx];
    setActiveTab(targetTab.id);
    tabRefs.current[targetTab.id]?.focus();
  };

  const renderTabButton = (tab, idx) => {
    const Icon = tab.icon;
    const selected = currentTab?.id === tab.id;
    return (
      <button
        key={tab.id}
        ref={el => { tabRefs.current[tab.id] = el; }}
        id={`locklab-admin-tab-${tab.id}`}
        data-locklab-tab-group={tab.group}
        type="button"
        role="tab"
        tabIndex={selected ? 0 : -1}
        aria-selected={selected}
        aria-controls={`locklab-admin-panel-${tab.id}`}
        onClick={() => setActiveTab(tab.id)}
        onKeyDown={e => onTabKeyDown(e, idx)}
        className={`min-w-[44px] min-h-[44px] px-3.5 border-b-2 text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap transition ${
          selected
            ? 'border-accent text-accent'
            : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
        }`}
      >
        {Icon && <Icon className="w-4 h-4" aria-hidden="true" />}
        <span>{tab.label}</span>
      </button>
    );
  };

  return (
    <div
      className={inline ? 'max-w-7xl mx-auto py-6 px-4 sm:px-6' : 'fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 overflow-y-auto'}
      role={inline ? 'region' : 'dialog'}
      aria-modal={!inline ? 'true' : undefined}
      aria-labelledby={titleId}
    >
      <div
        ref={dialogRef}
        className="w-full surface-card border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col min-h-[75vh]"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 surface-nav">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl badge-accent flex items-center justify-center shrink-0">
              <Shield className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h1 id={titleId} className="text-base font-bold text-slate-900 dark:text-white">
                {title}
              </h1>
              <p className="text-xs text-slate-600 dark:text-slate-400">{subtitle}</p>
            </div>
          </div>
          {onClose && (
            <button type="button" onClick={onClose} aria-label="Close Admin Panel" className="touch-target rounded-xl">
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          )}
        </div>

        {actionStatus && (
          <div
            role={actionStatus.tone === 'error' ? 'alert' : 'status'}
            aria-live={actionStatus.tone === 'error' ? 'assertive' : 'polite'}
            className={`px-6 py-2 border-b text-xs font-medium flex items-center justify-between gap-3 ${
              actionStatus.tone === 'error'
                ? 'bg-rose-500/15 border-rose-500/40 text-rose-800 dark:text-rose-200'
                : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-800 dark:text-emerald-300'
            }`}
          >
            <span>{actionStatus.message}</span>
            <button
              type="button"
              onClick={() => setActionStatus(null)}
              aria-label="Dismiss status message"
              className="touch-target min-w-[44px] min-h-[44px] rounded-lg shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        )}

        <div className="flex border-b border-slate-200 dark:border-slate-800 surface-nav px-4 gap-1 overflow-x-auto" role="tablist" aria-label="Admin sections">
          {universalTabs.map((tab, idx) => renderTabButton(tab, idx))}
          {universalTabs.length > 0 && domainTabs.length > 0 && (
            <span
              role="presentation"
              aria-hidden="true"
              data-locklab-tab-divider="true"
              className="my-2.5 mx-1.5 w-px bg-slate-200 dark:bg-slate-800 shrink-0"
            />
          )}
          {domainTabs.map((tab, idx) => renderTabButton(tab, universalTabs.length + idx))}
        </div>

        {currentTab && (
          <div
            id={`locklab-admin-panel-${currentTab.id}`}
            role="tabpanel"
            aria-labelledby={`locklab-admin-tab-${currentTab.id}`}
            className="p-6 flex-1 overflow-y-auto"
          >
            {currentTab.render({ socket, adminFetch, currentUserId, setActionStatus, setActionError })}
          </div>
        )}
      </div>
    </div>
  );
}

export default LockLabAdminShell;
