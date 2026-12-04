import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createRequire } from 'node:module';
import { ThemeProvider } from '@locklabs/theme';
import {
  LockLabAppShell,
  LockLabNavbar,
  LockLabAdminShell,
  LockLabAdminOverview,
  LockLabAdminGate,
  LockLabProfileShell,
  AppearanceControlsSection,
  resolveAppsDirectoryUrl,
  filterSwitcherApps
} from '../dist/index.mjs';
import { assertLockLabShellContract } from '../dist/testing/shellContract.mjs';

const require = createRequire(import.meta.url);
const cjsUi = require('../dist/index.cjs');

test('resolveAppsDirectoryUrl gates auto-discovery off on localhost unless appsEndpoint is explicitly supplied', () => {
  assert.equal(resolveAppsDirectoryUrl({ oidcIssuerUrl: 'https://oidc.lock.rip', hostname: 'localhost' }), '');
  assert.equal(
    resolveAppsDirectoryUrl({ oidcIssuerUrl: 'https://oidc.lock.rip', appsEndpoint: 'http://localhost:8080/api/apps', hostname: 'localhost' }),
    'http://localhost:8080/api/apps'
  );
  assert.equal(
    resolveAppsDirectoryUrl({ oidcIssuerUrl: 'https://oidc.lock.rip/', hostname: 'wheel.lock.rip' }),
    'https://oidc.lock.rip/api/apps'
  );
});

test('filterSwitcherApps returns empty unless authenticated and filters malformed items', () => {
  assert.deepEqual(filterSwitcherApps({ authenticated: false, apps: [{ url: 'https://a.lock.rip', name: 'A' }] }), []);
  assert.deepEqual(
    filterSwitcherApps({ authenticated: true, apps: [{ url: 'https://bingo.lock.rip', name: 'Bingo' }, { url: 123 }] }),
    [{ url: 'https://bingo.lock.rip', name: 'Bingo' }]
  );
});

test('LockLabNavbar renders Bunkr-aligned sticky header with conditional Admin visibility', () => {
  const memberHtml = renderToStaticMarkup(
    React.createElement(
      ThemeProvider,
      { defaultPalette: 'iris' },
      React.createElement(LockLabNavbar, {
        appName: 'GachaWheel',
        pathname: '/',
        navItems: [{ href: '/', label: 'Rooms' }],
        user: { id: 'u1', nickname: 'Kai', authenticated: true, isAdmin: false }
      })
    )
  );
  assert.match(memberHtml, /GachaWheel/);
  assert.match(memberHtml, /href="\/profile"/);
  assert.doesNotMatch(memberHtml, /href="\/admin"/);
  assert.doesNotMatch(memberHtml, /href="\/signin"/);

  const adminHtml = renderToStaticMarkup(
    React.createElement(
      ThemeProvider,
      { defaultPalette: 'cobalt' },
      React.createElement(LockLabNavbar, {
        appName: 'Bingo',
        navItems: [{ href: '/', label: 'Boards' }],
        user: { id: 'a1', nickname: 'Admin', authenticated: true, isAdmin: true }
      })
    )
  );
  assert.match(adminHtml, /href="\/admin"/);
});

test('LockLabAppShell + LockLabProfileShell + LockLabAdminShell render accessible landmarks and shared tabs', () => {
  const html = renderToStaticMarkup(
    React.createElement(
      ThemeProvider,
      null,
      React.createElement(
        LockLabAppShell,
        {
          navbarProps: {
            appName: 'Bunkr Browser',
            navItems: [{ href: '/', label: 'Catalog' }],
            user: { id: 'a1', nickname: 'Admin', authenticated: true, isAdmin: true }
          }
        },
        React.createElement(LockLabProfileShell, {
          user: { id: 'a1', nickname: 'Admin', authenticated: true, isAdmin: true, email: 'a@lock.rip' },
          onUpdateNickname: async () => {},
          onLogout: () => {}
        }),
        React.createElement(LockLabAdminShell, {
          appTabs: [{ id: 'overview', label: 'Overview', render: () => React.createElement('div', null, 'Overview body') }],
          initialTab: 'logs',
          currentUserId: 'a1'
        })
      )
    )
  );

  assert.match(html, /Skip to content/);
  assert.match(html, /3-Axis Dynamic Platform Theming/);
  assert.match(html, /role="tablist"/);
  assert.match(html, /role="tabpanel"/);
  assert.match(html, /Persisted Audit/);
  assert.match(html, /System Config/);
  assert.match(html, /Users &amp; RBAC/);
  assert.equal(typeof cjsUi.LockLabNavbar, 'function');
  assert.equal(typeof cjsUi.LockLabAdminShell, 'function');
  assert.equal(typeof cjsUi.LockLabAdminOverview, 'function');
  assert.equal(typeof cjsUi.LockLabAdminGate, 'function');
  assert.equal(typeof assertLockLabShellContract, 'function');
});

test('Anchored Bookends topbar isolates appActions left of fixed universal-right order', () => {
  const html = renderToStaticMarkup(
    React.createElement(
      ThemeProvider,
      null,
      React.createElement(LockLabNavbar, {
        appName: 'Bingo',
        navItems: [{ href: '/tiles', label: 'Tile Pool' }],
        appActions: React.createElement('button', { type: 'button' }, 'App Action'),
        user: { id: 'u1', nickname: 'Player', authenticated: false, isAdmin: false }
      })
    )
  );

  const actionsIdx = html.indexOf('data-locklab-zone="app-actions"');
  const universalIdx = html.indexOf('data-locklab-zone="universal-right"');
  const signInIdx = html.indexOf('href="/signin"');
  const profileIdx = html.indexOf('href="/profile"');
  const themeIdx = html.indexOf('aria-label="Switch to ');

  assert.ok(actionsIdx > 0 && universalIdx > actionsIdx);
  assert.ok(signInIdx > universalIdx && profileIdx > signInIdx && themeIdx > profileIdx);
});

test('LockLabAdminShell puts universal tabs in canonical order before separator & app tabs', () => {
  const html = renderToStaticMarkup(
    React.createElement(LockLabAdminShell, {
      overviewTab: { render: () => React.createElement(LockLabAdminOverview, { metrics: [{ label: 'Users', value: 5 }], runtime: { version: '1.1.0', nodeVersion: 'v22', dialect: 'sqlite', memoryRssMb: 42 }, onRefresh: () => {} }) },
      appTabs: [
        { id: 'presets', label: 'Room Presets', render: () => React.createElement('div', null, 'Presets') },
        { id: 'catalog', label: 'Anime Cache', render: () => React.createElement('div', null, 'Catalog') }
      ],
      sharedTabOverrides: {
        users: () => React.createElement('div', null, 'Custom Users')
      },
      currentUserId: 'ADMIN001'
    })
  );

  const ovIdx = html.indexOf('id="locklab-admin-tab-overview"');
  const usIdx = html.indexOf('id="locklab-admin-tab-users"');
  const stIdx = html.indexOf('id="locklab-admin-tab-settings"');
  const dbIdx = html.indexOf('id="locklab-admin-tab-database"');
  const lgIdx = html.indexOf('id="locklab-admin-tab-logs"');
  const sepIdx = html.indexOf('data-locklab-tab-divider="true"');
  const appIdx = html.indexOf('id="locklab-admin-tab-presets"');

  assert.ok(ovIdx > 0 && usIdx > ovIdx && stIdx > usIdx && dbIdx > stIdx && lgIdx > dbIdx);
  assert.ok(sepIdx > lgIdx && appIdx > sepIdx);
  assert.doesNotMatch(html, /role="separator"/);
  assert.match(html, /Users &amp; RBAC/);
});

test('LockLabProfileShell renders Identity, Appearance (10 palettes), PWA before app sections', () => {
  const profileHtml = renderToStaticMarkup(
    React.createElement(
      ThemeProvider,
      null,
      React.createElement(
        LockLabProfileShell,
        {
          user: { id: 'u1', nickname: 'Kai', authenticated: true, email: 'k@lock.rip' },
          pwaState: { isInstallable: false, isStandalone: false, appVersion: '2.9.0', shortCommit: 'abc1234' },
          onUpdateNickname: async () => {},
          onLogout: () => {}
        },
        React.createElement('section', null, 'App Unique Profile Card')
      )
    )
  );

  const idIdx = profileHtml.indexOf('aria-label="Account identity"');
  const appAppearanceIdx = profileHtml.indexOf('aria-label="Dynamic platform appearance settings"');
  const pwaIdx = profileHtml.indexOf('aria-label="Progressive Web App installation"');
  const appSectionIdx = profileHtml.indexOf('data-locklab-zone="profile-app-sections"');

  assert.ok(idIdx > 0 && appAppearanceIdx > idIdx && pwaIdx > appAppearanceIdx && appSectionIdx > pwaIdx);
  assert.match(profileHtml, /v2\.9\.0 \(abc1234\)/);

  const paletteHtml = renderToStaticMarkup(
    React.createElement(ThemeProvider, null, React.createElement(AppearanceControlsSection))
  );
  for (const id of ['iris', 'shibuya', 'cobalt', 'crimson', 'system', 'blue', 'green', 'orange', 'purple', 'rose']) {
    assert.ok(paletteHtml.includes(`data-palette-swatch="${id}"`), `Missing palette swatch ${id}`);
  }

  const gateBlocked = renderToStaticMarkup(React.createElement(LockLabAdminGate, { loading: false, isAuthorized: false }));
  assert.match(gateBlocked, /Administrator Access Required/);
});

test('LockLabNavbar renders declarative mobile account menu and omits redundant "/" app-menu trigger', () => {
  const homeOnlyHtml = renderToStaticMarkup(
    React.createElement(
      ThemeProvider,
      null,
      React.createElement(LockLabNavbar, {
        appName: 'GachaWheel',
        navItems: [{ href: '/', label: 'Rooms' }],
        user: { id: 'u1', nickname: 'Kai', authenticated: true, isAdmin: false }
      })
    )
  );
  assert.match(homeOnlyHtml, /data-locklab-zone="brand-name"/);
  assert.match(homeOnlyHtml, /data-locklab-zone="mobile-right"/);
  assert.match(homeOnlyHtml, /data-locklab-mobile-trigger="account"/);
  assert.doesNotMatch(homeOnlyHtml, /data-locklab-mobile-trigger="app-menu"/);

  const subrouteHtml = renderToStaticMarkup(
    React.createElement(
      ThemeProvider,
      null,
      React.createElement(LockLabNavbar, {
        appName: 'Dumbass Bingo',
        navItems: [{ href: '/tiles', label: 'Tile Pool' }],
        menuItems: [
          { id: 'docs', href: '/docs', label: 'How to Play & Rules' },
          { id: 'logs', href: '/logs', label: 'Audit Logs', section: 'Admin Only', tone: 'info' }
        ],
        menuLabel: 'More options',
        user: { id: 'a1', nickname: 'Admin', authenticated: true, isAdmin: true }
      })
    )
  );
  assert.match(subrouteHtml, /data-locklab-mobile-trigger="app-menu"/);
  assert.match(subrouteHtml, /data-locklab-mobile-trigger="account"/);
  assert.match(subrouteHtml, /aria-label="More options"/);
});
