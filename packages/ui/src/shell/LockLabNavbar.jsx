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
  rightExtra = null
}) {
  const { resolvedTheme, toggleTheme } = useTheme();
  const resolvedPath = pathname || (typeof window !== 'undefined' ? window.location.pathname : '/');

  const isActive = (path, match) => {
    if (typeof match === 'function') return Boolean(match(resolvedPath));
    return resolvedPath === path;
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 dark:border-slate-800 surface-nav">
      <div className="max-w-[1750px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <LinkComponent
            href="/"
            className="flex items-center gap-2.5 min-h-[44px] pr-2 rounded-xl focus-visible:outline-none"
          >
            <span className="w-9 h-9 rounded-xl btn-accent flex items-center justify-center font-extrabold text-base shrink-0">
              <BrandIcon className="w-5 h-5" aria-hidden="true" />
            </span>
            <span className="font-bold text-slate-900 dark:text-white tracking-tight truncate">
              {appName}
            </span>
          </LinkComponent>
          <LockLabAppSwitcher oidcIssuerUrl={oidcIssuerUrl} appsEndpoint={appsEndpoint} user={user} />
          <SyncStatusPill syncState={syncState} />
        </div>

        <nav aria-label="Primary navigation" className="flex items-center gap-1.5 sm:gap-2">
          {navItems.map(item => {
            const ItemIcon = item.icon;
            const active = isActive(item.href, item.activeMatch);
            return (
              <LinkComponent
                key={item.href}
                href={item.href}
                className={`touch-target px-3 rounded-xl text-sm font-medium gap-1.5 transition ${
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

          <LinkComponent
            href="/profile"
            className={`touch-target px-3 rounded-xl text-sm font-medium gap-1.5 transition ${
              isActive('/profile')
                ? 'badge-accent'
                : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
            }`}
          >
            <User className="w-4 h-4" aria-hidden="true" />
            <span className="hidden sm:inline">{user?.nickname || 'Profile'}</span>
            <span className="sr-only"> Profile and Appearance</span>
          </LinkComponent>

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

          {rightExtra}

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
        </nav>
      </div>
    </header>
  );
}

export default LockLabNavbar;
