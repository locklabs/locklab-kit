import React from 'react';
import { Shield, User, Sun, Moon, LogIn, Sparkles } from 'lucide-react';
import { useTheme } from '@locklabs/theme';
import SyncStatusPill from '../primitives/SyncStatusPill.jsx';
import LockLabAppSwitcher from './LockLabAppSwitcher.jsx';

export function LockLabNavbar({
  appName = 'LockLab App',
  brandIcon: BrandIcon = Sparkles,
  LinkComponent = 'a',
  pathname = '/',
  navItems = [],
  user = null,
  syncState = null,
  oidcIssuerUrl = '',
  appsEndpoint = '',
  showSignIn = true,
  appActions = null,
  rightExtra = null
}) {
  const { resolvedTheme, toggleTheme } = useTheme();
  const resolvedPath = pathname || (typeof window !== 'undefined' ? window.location.pathname : '/');
  const resolvedAppActions = appActions ?? rightExtra;
  const hasSyncBadge = Boolean(
    syncState &&
      ((syncState.status && syncState.status !== 'synced' && syncState.status !== 'idle') ||
        (syncState.pendingCount || 0) > 0)
  );
  const hasAppActions = Boolean(resolvedAppActions || hasSyncBadge);

  const isActive = (path, match) => {
    if (typeof match === 'function') return Boolean(match(resolvedPath));
    return resolvedPath === path;
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 dark:border-slate-800 surface-nav">
      <div className="max-w-[1750px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        <div data-locklab-zone="left" className="flex items-center gap-2 sm:gap-3 min-w-0">
          <LockLabAppSwitcher oidcIssuerUrl={oidcIssuerUrl} appsEndpoint={appsEndpoint} user={user} />
          <LinkComponent
            href="/"
            className="flex items-center gap-2.5 min-h-[44px] pr-1.5 rounded-xl focus-visible:outline-none min-w-0"
          >
            <span className="w-9 h-9 rounded-xl btn-accent flex items-center justify-center font-extrabold text-base shrink-0">
              <BrandIcon className="w-5 h-5" aria-hidden="true" />
            </span>
            <span className="font-bold text-slate-900 dark:text-white tracking-tight truncate max-w-[120px] sm:max-w-[200px]">
              {appName}
            </span>
          </LinkComponent>
          {navItems.length > 0 && (
            <>
              <span aria-hidden="true" className="hidden sm:block h-5 w-px bg-slate-200 dark:bg-slate-800 shrink-0" />
              <div data-locklab-zone="app-nav" className="flex items-center gap-1 min-w-0">
                {navItems.map(item => {
                  const ItemIcon = item.icon;
                  const active = isActive(item.href, item.activeMatch);
                  return (
                    <LinkComponent
                      key={item.href}
                      href={item.href}
                      className={`touch-target px-2.5 sm:px-3 rounded-xl text-sm font-medium gap-1.5 transition shrink-0 ${
                        active
                          ? 'badge-accent'
                          : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                      }`}
                    >
                      {ItemIcon && <ItemIcon className="w-4 h-4" aria-hidden="true" />}
                      <span>{item.label}</span>
                    </LinkComponent>
                  );
                })}
              </div>
            </>
          )}
        </div>

        <nav aria-label="Primary navigation" data-locklab-zone="right" className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <div data-locklab-zone="app-actions" className="flex items-center gap-1.5 shrink-0">
            <SyncStatusPill syncState={syncState} />
            {resolvedAppActions}
          </div>

          {hasAppActions && (
            <span aria-hidden="true" className="h-5 w-px bg-slate-200 dark:bg-slate-800 mx-0.5 shrink-0" />
          )}

          <div data-locklab-zone="universal-right" className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {showSignIn && !user?.authenticated && (
              <LinkComponent
                href="/signin"
                className={`touch-target px-3 rounded-xl text-sm font-medium gap-1.5 transition ${
                  isActive('/signin')
                    ? 'btn-accent'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                }`}
              >
                <LogIn className="w-4 h-4" aria-hidden="true" />
                <span className="hidden sm:inline">Sign In</span>
              </LinkComponent>
            )}

            {user?.isAdmin && (
              <LinkComponent
                href="/admin"
                className={`touch-target px-3 rounded-xl text-sm font-medium gap-1.5 transition ${
                  isActive('/admin')
                    ? 'badge-accent'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                }`}
              >
                <Shield className="w-4 h-4" aria-hidden="true" />
                <span className="hidden sm:inline">Admin</span>
              </LinkComponent>
            )}

            <LinkComponent
              href="/profile"
              className={`touch-target px-3 rounded-xl text-sm font-medium gap-1.5 transition ${
                isActive('/profile')
                  ? 'badge-accent'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
              }`}
            >
              <User className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline max-w-[120px] truncate">{user?.nickname || 'Profile'}</span>
              <span className="sr-only"> Profile and Appearance</span>
            </LinkComponent>

            <button
              type="button"
              onClick={toggleTheme}
              className="touch-target rounded-xl text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition"
              aria-label={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} mode`}
            >
              {resolvedTheme === 'dark' ? (
                <Sun className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Moon className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </nav>
      </div>
    </header>
  );
}

export default LockLabNavbar;
