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
  LockLabProfileShell,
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
  assert.equal(typeof assertLockLabShellContract, 'function');
});
