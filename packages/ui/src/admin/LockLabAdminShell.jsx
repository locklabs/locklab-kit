import React, { useState, useCallback, useRef, useMemo } from 'react';
import { X, Shield, Terminal, Sliders, Database, Users } from 'lucide-react';
import { useFocusTrap } from '../hooks/useFocusTrap.js';
import LiveLogsTab from './tabs/LiveLogsTab.jsx';
import SystemConfigTab from './tabs/SystemConfigTab.jsx';
import DatabaseTab from './tabs/DatabaseTab.jsx';
import UsersTab from './tabs/UsersTab.jsx';

export function LockLabAdminShell({
  isOpen = true,
  onClose,
  inline = true,
  initialTab,
  title = 'Administration Control Plane',
  subtitle = 'Runtime configuration, schema migrations, structured audit logs, and RBAC',
  appTabs = [],
  sharedTabs = { logs: true, settings: true, database: true, users: true },
  socket = null,
  currentUserId = null,
  adminFetch: customAdminFetch = null,
  usersTabProps = {}
}) {
  const tabs = useMemo(() => {
    const builtIn = [];
    if (sharedTabs?.logs !== false) {
      builtIn.push({
        id: 'logs',
        label: 'Live Logs',
        icon: Terminal,
        render: ctx => <LiveLogsTab socket={ctx.socket} adminFetch={ctx.adminFetch} setActionStatus={ctx.setActionStatus} />
      });
    }
    if (sharedTabs?.settings !== false) {
      builtIn.push({
        id: 'settings',
        label: 'System Config',
        icon: Sliders,
        render: ctx => <SystemConfigTab adminFetch={ctx.adminFetch} setActionStatus={ctx.setActionStatus} />
      });
    }
    if (sharedTabs?.database !== false) {
      builtIn.push({
        id: 'database',
        label: 'Database',
        icon: Database,
        render: ctx => <DatabaseTab adminFetch={ctx.adminFetch} setActionStatus={ctx.setActionStatus} />
      });
    }
    if (sharedTabs?.users !== false) {
      builtIn.push({
        id: 'users',
        label: 'Users & RBAC',
        icon: Users,
        render: ctx => (
          <UsersTab
            adminFetch={ctx.adminFetch}
            currentUserId={ctx.currentUserId}
            setActionStatus={ctx.setActionStatus}
            {...usersTabProps}
          />
        )
      });
    }

    // Place overview-like app tabs first, insert domain tabs before logs, or let caller specify order cleanly
    const ordered = [...appTabs, ...builtIn];
    const seen = new Set();
    return ordered.filter(t => {
      if (!t?.id || seen.has(t.id)) return false;
      seen.add(t.id);
      return true;
    });
  }, [appTabs, sharedTabs, usersTabProps]);

  const [activeTab, setActiveTab] = useState(() => initialTab || tabs[0]?.id || 'logs');
  const [actionStatus, setActionStatus] = useState(null);
  const dialogRef = useRef(null);
  const tabRefs = useRef({});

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

  return (
    <div
      className={inline ? 'max-w-7xl mx-auto py-6 px-4' : 'fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 overflow-y-auto'}
      role={inline ? 'region' : 'dialog'}
      aria-modal={!inline ? 'true' : undefined}
      aria-labelledby="locklab-admin-panel-title"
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
              <h1 id="locklab-admin-panel-title" className="text-base font-bold text-slate-900 dark:text-white">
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
            role="status"
            aria-live="polite"
            className="px-6 py-2 bg-emerald-500/10 border-b border-emerald-500/30 text-xs font-medium text-emerald-800 dark:text-emerald-300 flex items-center justify-between"
          >
            <span>{actionStatus}</span>
            <button
              type="button"
              onClick={() => setActionStatus(null)}
              aria-label="Dismiss status message"
              className="touch-target rounded-lg"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        )}

        <div className="flex border-b border-slate-200 dark:border-slate-800 surface-nav px-4 gap-1 overflow-x-auto" role="tablist" aria-label="Admin sections">
          {tabs.map((tab, idx) => {
            const Icon = tab.icon;
            const selected = currentTab?.id === tab.id;
            return (
              <button
                key={tab.id}
                ref={el => { tabRefs.current[tab.id] = el; }}
                id={`locklab-admin-tab-${tab.id}`}
                type="button"
                role="tab"
                tabIndex={selected ? 0 : -1}
                aria-selected={selected}
                aria-controls={`locklab-admin-panel-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={e => onTabKeyDown(e, idx)}
                className={`min-h-[44px] px-3.5 border-b-2 text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap transition ${
                  selected
                    ? 'border-accent text-accent'
                    : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {Icon && <Icon className="w-4 h-4" aria-hidden="true" />}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {currentTab && (
          <div
            id={`locklab-admin-panel-${currentTab.id}`}
            role="tabpanel"
            aria-labelledby={`locklab-admin-tab-${currentTab.id}`}
            className="p-6 flex-1 overflow-y-auto"
          >
            {currentTab.render({ socket, adminFetch, currentUserId, setActionStatus })}
          </div>
        )}
      </div>
    </div>
  );
}

export default LockLabAdminShell;
