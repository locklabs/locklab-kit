import React, { useState, useEffect, useRef } from 'react';
import { Shield, User, Sun, Moon, LogIn, Sparkles, MoreVertical } from 'lucide-react';
import { useTheme } from '@locklabs/theme';
import SyncStatusPill from '../primitives/SyncStatusPill.jsx';
import LockLabAppSwitcher from './LockLabAppSwitcher.jsx';

function menuItemToneClass(tone = 'default', active = false) {
  if (active) {
    return 'badge-accent font-semibold';
  }
  switch (tone) {
    case 'accent':
      return 'text-accent font-semibold hover:bg-slate-200/70 dark:hover:bg-slate-800/80';
    case 'danger':
      return 'text-rose-700 dark:text-rose-300 font-semibold hover:bg-rose-50 dark:hover:bg-rose-950/40';
    case 'info':
      return 'text-cyan-800 dark:text-cyan-300 font-semibold hover:bg-cyan-50 dark:hover:bg-cyan-950/40';
    default:
      return 'text-slate-800 dark:text-slate-100 font-medium hover:bg-slate-200/70 dark:hover:bg-slate-800/80';
  }
}

function MenuActionRow({ item, LinkComponent, isActive, onClose }) {
  const ItemIcon = item.icon;
  const active = item.href ? isActive(item.href, item.activeMatch) : false;
  const classes = `w-full min-h-[44px] px-3 py-2 rounded-xl text-xs flex items-center gap-2.5 transition focus-visible:outline-none ${menuItemToneClass(item.tone, active)}`;

  if (item.href) {
    return (
      <LinkComponent
        href={item.href}
        role="menuitem"
        onClick={() => {
          item.onClick?.();
          onClose();
        }}
        className={classes}
      >
        {ItemIcon && <ItemIcon className="w-4 h-4 shrink-0" aria-hidden="true" />}
        <span className="truncate">{item.label}</span>
      </LinkComponent>
    );
  }

  return (
    <button
      type="button"
      role="menuitem"
      onClick={() => {
        onClose();
        item.onClick?.();
      }}
      className={`${classes} text-left`}
    >
      {ItemIcon && <ItemIcon className="w-4 h-4 shrink-0" aria-hidden="true" />}
      <span className="truncate">{item.label}</span>
    </button>
  );
}

function AppMenuPopover({ popoverId, topNavItems = [], menuItems = [], menuLabel, isActive, LinkComponent, onClose }) {
  const unsectioned = menuItems.filter(item => item && !item.section);
  const sectionNames = [];
  for (const item of menuItems) {
    if (item?.section && !sectionNames.includes(item.section)) {
      sectionNames.push(item.section);
    }
  }
  const hasPrimaryGroup = topNavItems.length > 0 || unsectioned.length > 0;

  return (
    <div
      data-locklab-popover={popoverId}
      className="absolute right-0 mt-2 w-64 max-w-[calc(100vw-2rem)] surface-card border border-slate-200 dark:border-slate-800 shadow-2xl p-2 z-50 space-y-1.5"
    >
      {hasPrimaryGroup && (
        <div role="menu" aria-label={menuLabel} className="space-y-1">
          {topNavItems.map(item => (
            <MenuActionRow
              key={item.href}
              item={item}
              LinkComponent={LinkComponent}
              isActive={isActive}
              onClose={onClose}
            />
          ))}
          {topNavItems.length > 0 && unsectioned.length > 0 && (
            <div role="separator" className="my-1 border-t border-slate-200 dark:border-slate-800" />
          )}
          {unsectioned.map((item, idx) => (
            <MenuActionRow
              key={item.id || item.href || `${item.label}-${idx}`}
              item={item}
              LinkComponent={LinkComponent}
              isActive={isActive}
              onClose={onClose}
            />
          ))}
        </div>
      )}

      {sectionNames.map((sectionName, sIdx) => {
        const items = menuItems.filter(item => item?.section === sectionName);
        if (items.length === 0) return null;
        return (
          <div
            key={sectionName}
            className={
              hasPrimaryGroup || sIdx > 0
                ? 'pt-1.5 border-t border-slate-200 dark:border-slate-800 space-y-1'
                : 'space-y-1'
            }
          >
            <div className="px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
              {sectionName}
            </div>
            <div role="menu" aria-label={sectionName} className="space-y-1">
              {items.map((item, idx) => (
                <MenuActionRow
                  key={item.id || item.href || `${item.label}-${idx}`}
                  item={item}
                  LinkComponent={LinkComponent}
                  isActive={isActive}
                  onClose={onClose}
                />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function LockLabNavbar({
  appName = 'LockLab App',
  brandIcon: BrandIcon = Sparkles,
  LinkComponent = 'a',
  pathname = '/',
  navItems = [],
  menuItems = [],
  menuLabel = 'More options',
  user = null,
  syncState = null,
  oidcIssuerUrl = '',
  appsEndpoint = '',
  showSignIn = true,
  appActions = null,
  rightExtra = null
}) {
  const { resolvedTheme, toggleTheme } = useTheme();
  const [openMenu, setOpenMenu] = useState(null);
  const navRef = useRef(null);

  const resolvedPath = pathname || (typeof window !== 'undefined' ? window.location.pathname : '/');
  const resolvedAppActions = appActions ?? rightExtra;
  const safeMenuItems = Array.isArray(menuItems) ? menuItems.filter(Boolean) : [];
  const safeNavItems = Array.isArray(navItems) ? navItems.filter(Boolean) : [];
  const mobileNavItems = safeNavItems.filter(item => item.href && item.href !== '/');

  const hasSyncBadge = Boolean(
    syncState &&
      ((syncState.status && syncState.status !== 'synced' && syncState.status !== 'idle') ||
        (syncState.pendingCount || 0) > 0)
  );
  const hasDesktopAppActions = Boolean(resolvedAppActions || hasSyncBadge || safeMenuItems.length > 0);
  const hasMobileAppMenu = mobileNavItems.length > 0 || safeMenuItems.length > 0;

  useEffect(() => {
    setOpenMenu(null);
  }, [resolvedPath]);

  useEffect(() => {
    if (!openMenu || typeof window === 'undefined') return undefined;
    const onPointerDown = e => {
      if (navRef.current && !navRef.current.contains(e.target)) {
        setOpenMenu(null);
      }
    };
    const onKeyDown = e => {
      if (e.key === 'Escape') setOpenMenu(null);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [openMenu]);

  const isActive = (path, match) => {
    if (typeof match === 'function') return Boolean(match(resolvedPath));
    return resolvedPath === path;
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 dark:border-slate-800 surface-nav">
      <div className="max-w-[1750px] mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-3">
        <div data-locklab-zone="left" className="flex items-center gap-1.5 sm:gap-3 min-w-0 flex-1 md:flex-initial">
          <LockLabAppSwitcher oidcIssuerUrl={oidcIssuerUrl} appsEndpoint={appsEndpoint} user={user} />
          <LinkComponent
            href="/"
            className="flex items-center gap-2 sm:gap-2.5 min-h-[44px] pr-1 rounded-xl focus-visible:outline-none min-w-0"
          >
            <span className="w-9 h-9 rounded-xl btn-accent flex items-center justify-center font-extrabold text-base shrink-0">
              <BrandIcon className="w-5 h-5" aria-hidden="true" />
            </span>
            <span
              data-locklab-zone="brand-name"
              className="font-bold text-slate-900 dark:text-white tracking-tight text-sm sm:text-base whitespace-nowrap truncate"
            >
              {appName}
            </span>
          </LinkComponent>

          {safeNavItems.length > 0 && (
            <>
              <span aria-hidden="true" className="hidden md:block h-5 w-px bg-slate-300 dark:bg-white/15 shrink-0" />
              <div data-locklab-zone="app-nav" className="hidden md:flex items-center gap-1 min-w-0">
                {safeNavItems.map(item => {
                  const ItemIcon = item.icon;
                  const active = isActive(item.href, item.activeMatch);
                  return (
                    <LinkComponent
                      key={item.href}
                      href={item.href}
                      className={`touch-target px-3 rounded-xl text-sm font-medium gap-1.5 transition shrink-0 ${
                        active
                          ? 'badge-accent'
                          : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                      }`}
                    >
                      {ItemIcon && <ItemIcon className="w-4 h-4 shrink-0" aria-hidden="true" />}
                      <span>{item.label}</span>
                    </LinkComponent>
                  );
                })}
              </div>
            </>
          )}
        </div>

        <nav
          aria-label="Primary navigation"
          ref={navRef}
          data-locklab-zone="right"
          className="flex items-center gap-1.5 md:gap-2 shrink-0"
        >
          {/* Desktop Bookends */}
          <div className="hidden md:flex items-center gap-2 shrink-0">
            <div data-locklab-zone="app-actions" className="flex items-center gap-1.5 shrink-0">
              <SyncStatusPill syncState={syncState} />
              {resolvedAppActions}
              {safeMenuItems.length > 0 && (
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setOpenMenu(prev => (prev === 'desktop-more' ? null : 'desktop-more'))}
                    aria-label={menuLabel}
                    aria-haspopup="menu"
                    aria-expanded={openMenu === 'desktop-more'}
                    className="touch-target rounded-xl text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition"
                  >
                    <MoreVertical className="w-4 h-4" aria-hidden="true" />
                  </button>
                  {openMenu === 'desktop-more' && (
                    <AppMenuPopover
                      popoverId="desktop-more"
                      topNavItems={[]}
                      menuItems={safeMenuItems}
                      menuLabel={menuLabel}
                      isActive={isActive}
                      LinkComponent={LinkComponent}
                      onClose={() => setOpenMenu(null)}
                    />
                  )}
                </div>
              )}
            </div>

            {hasDesktopAppActions && (
              <span aria-hidden="true" className="h-5 w-px bg-slate-300 dark:bg-white/15 mx-0.5 shrink-0" />
            )}

            <div data-locklab-zone="universal-right" className="flex items-center gap-1.5 md:gap-2 shrink-0">
              {showSignIn && !user?.authenticated && (
                <LinkComponent
                  href="/signin"
                  className={`touch-target px-3 rounded-xl text-sm font-medium gap-1.5 transition ${
                    isActive('/signin')
                      ? 'btn-accent'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                  }`}
                >
                  <LogIn className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Sign In</span>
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
                  <Shield className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Admin</span>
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
                <User className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="max-w-[120px] truncate">{user?.nickname || 'Profile'}</span>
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
          </div>

          {/* Mobile Collapsed Controls */}
          <div data-locklab-zone="mobile-right" className="flex md:hidden items-center gap-1 shrink-0">
            <SyncStatusPill syncState={syncState} />
            {resolvedAppActions}

            {hasMobileAppMenu && (
              <div className="relative">
                <button
                  type="button"
                  data-locklab-mobile-trigger="app-menu"
                  onClick={() => setOpenMenu(prev => (prev === 'mobile-app' ? null : 'mobile-app'))}
                  aria-label={menuLabel}
                  aria-haspopup="menu"
                  aria-expanded={openMenu === 'mobile-app'}
                  className="touch-target rounded-xl text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition"
                >
                  <MoreVertical className="w-4 h-4" aria-hidden="true" />
                </button>
                {openMenu === 'mobile-app' && (
                  <AppMenuPopover
                    popoverId="mobile-app"
                    topNavItems={mobileNavItems}
                    menuItems={safeMenuItems}
                    menuLabel={menuLabel}
                    isActive={isActive}
                    LinkComponent={LinkComponent}
                    onClose={() => setOpenMenu(null)}
                  />
                )}
              </div>
            )}

            <div data-locklab-zone="mobile-account" className="relative">
              <button
                type="button"
                data-locklab-mobile-trigger="account"
                onClick={() => setOpenMenu(prev => (prev === 'mobile-account' ? null : 'mobile-account'))}
                aria-label="Account and theme menu"
                aria-haspopup="menu"
                aria-expanded={openMenu === 'mobile-account'}
                className="touch-target rounded-xl text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition"
              >
                <User className="w-4 h-4" aria-hidden="true" />
              </button>

              {openMenu === 'mobile-account' && (
                <div
                  data-locklab-popover="account"
                  className="absolute right-0 mt-2 w-64 max-w-[calc(100vw-2rem)] surface-card border border-slate-200 dark:border-slate-800 shadow-2xl p-2 z-50"
                >
                  <div className="px-2.5 py-1.5 mb-1 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {user?.nickname || 'Profile'}
                    </span>
                    {user?.isAdmin && (
                      <span className="px-1.5 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider badge-accent shrink-0">
                        Admin
                      </span>
                    )}
                  </div>
                  <div role="menu" aria-label="Account and theme menu" className="space-y-1">
                    {showSignIn && !user?.authenticated && (
                      <LinkComponent
                        href="/signin"
                        role="menuitem"
                        onClick={() => setOpenMenu(null)}
                        className={`w-full min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-2.5 transition ${
                          isActive('/signin')
                            ? 'btn-accent'
                            : 'text-slate-800 dark:text-slate-100 hover:bg-slate-200/70 dark:hover:bg-slate-800/80'
                        }`}
                      >
                        <LogIn className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>Sign In</span>
                      </LinkComponent>
                    )}

                    {user?.isAdmin && (
                      <LinkComponent
                        href="/admin"
                        role="menuitem"
                        onClick={() => setOpenMenu(null)}
                        className={`w-full min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-2.5 transition ${
                          isActive('/admin')
                            ? 'badge-accent'
                            : 'text-slate-800 dark:text-slate-100 hover:bg-slate-200/70 dark:hover:bg-slate-800/80'
                        }`}
                      >
                        <Shield className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>Admin</span>
                      </LinkComponent>
                    )}

                    <LinkComponent
                      href="/profile"
                      role="menuitem"
                      onClick={() => setOpenMenu(null)}
                      className={`w-full min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-2.5 transition ${
                        isActive('/profile')
                          ? 'badge-accent'
                          : 'text-slate-800 dark:text-slate-100 hover:bg-slate-200/70 dark:hover:bg-slate-800/80'
                      }`}
                    >
                      <User className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Profile &amp; Appearance</span>
                    </LinkComponent>

                    <div role="separator" className="my-1 border-t border-slate-200 dark:border-slate-800" />

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        toggleTheme();
                        setOpenMenu(null);
                      }}
                      aria-label={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} mode`}
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-2.5 text-slate-800 dark:text-slate-100 hover:bg-slate-200/70 dark:hover:bg-slate-800/80 transition text-left"
                    >
                      {resolvedTheme === 'dark' ? (
                        <Sun className="w-4 h-4 shrink-0" aria-hidden="true" />
                      ) : (
                        <Moon className="w-4 h-4 shrink-0" aria-hidden="true" />
                      )}
                      <span>Switch to {resolvedTheme === 'dark' ? 'light' : 'dark'} mode</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </nav>
      </div>
    </header>
  );
}

export default LockLabNavbar;
