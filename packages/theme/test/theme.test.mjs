import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import postcss from 'postcss';
import tailwindcss from 'tailwindcss';
import { VALID_PALETTES, clampMonetRgbForTheme, detectPlatformStyle } from '../dist/index.mjs';
import { buildThemeBootScript } from '../dist/anti-fouc.mjs';

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const preset = require('../dist/tailwind-preset.cjs');
const cjsTheme = require('../dist/index.cjs');

test('tokens.css defines all Spatial Ceramic palettes and preserves circular controls in Metro', () => {
  const css = fs.readFileSync(path.join(__dirname, '../dist/tokens.css'), 'utf8');
  for (const pal of ['shibuya', 'iris', 'cobalt', 'crimson']) {
    assert.match(css, new RegExp(`\\.palette-${pal}`), `missing .palette-${pal}`);
  }
  assert.match(css, /\.locklab-circle,\s*\.style-metro\s+\.locklab-circle\s*\{\s*border-radius:\s*9999px\s*!important;/);
  assert.doesNotMatch(css, /@tailwind/, 'tokens.css must stay free of @tailwind directives so LightningCSS @import ordering stays valid');
});

test('tailwind preset registers component classes in Tailwind components layer and loads cleanly in both CJS and ESM', async () => {
  const esmPresetMod = await import('../dist/tailwind-preset.mjs');
  const esmPreset = esmPresetMod.default;
  assert.equal(esmPreset.darkMode, 'class');
  assert.equal(preset.darkMode, 'class');
  assert.equal(Array.isArray(esmPreset.plugins), true);
  assert.equal(esmPreset.plugins.length, 1);

  const recordedComponents = [];
  assert.equal(Array.isArray(preset.plugins), true);
  assert.equal(preset.plugins.length, 1);
  preset.plugins[0].handler({
    addComponents(obj) {
      recordedComponents.push(obj);
    }
  });
  assert.equal(recordedComponents.length, 1);
  const compKeys = Object.keys(recordedComponents[0]);
  for (const cls of ['.touch-target', '.btn-accent', '.badge-accent', '.surface-card', '.surface-nav', '.surface-well']) {
    assert.ok(compKeys.includes(cls), `missing Tailwind component class ${cls}`);
  }
});

test('buildThemeBootScript encodes storagePrefix and defaults safely and CJS/ESM exports match', () => {
  const script = buildThemeBootScript({ storagePrefix: 'gachawheel', defaultPalette: 'shibuya' });
  assert.match(script, /gachawheel/);
  assert.match(script, /shibuya/);
  assert.ok(VALID_PALETTES.includes('shibuya'));
  assert.equal(typeof cjsTheme.ThemeProvider, 'function');
  assert.equal(typeof cjsTheme.useTheme, 'function');
  assert.equal(detectPlatformStyle('Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0)'), 'glass');
  assert.equal(detectPlatformStyle('Mozilla/5.0 (Windows NT 10.0; Win64; x64)'), 'metro');
  assert.equal(detectPlatformStyle('Mozilla/5.0 (Linux; Android 14; Pixel 8)'), 'material');
});

test('clampMonetRgbForTheme guarantees dark text contrast in light mode and light luminance in dark mode', () => {
  const light = clampMonetRgbForTheme(245, 220, 120, false);
  assert.equal(light.onPrimary, '#ffffff');
  const dark = clampMonetRgbForTheme(30, 20, 60, true);
  assert.ok(dark.prB > 60);
});

import vm from 'node:vm';

test('Tailwind places .btn-accent before .rounded-full so rounded-full circular controls always win', async () => {
  const result = await postcss([
    tailwindcss({
      presets: [preset],
      content: [{ raw: '<button class="btn-accent rounded-full touch-target"></button>', extension: 'html' }]
    })
  ]).process('@tailwind components;\n@tailwind utilities;', { from: undefined });

  const btnIdx = result.css.indexOf('.btn-accent');
  const roundIdx = result.css.indexOf('.rounded-full');
  assert.ok(btnIdx !== -1, '.btn-accent missing from compiled CSS');
  assert.ok(roundIdx !== -1, '.rounded-full missing from compiled CSS');
  assert.ok(btnIdx < roundIdx, `.btn-accent (${btnIdx}) must emit before .rounded-full (${roundIdx}) so rounded-full wins`);
});

test('buildThemeBootScript defaults Android devices without saved palette to palette-system (zero FOUC)', () => {
  function runBootScript(userAgent, stored = {}) {
    const classes = new Set();
    const script = buildThemeBootScript({ storagePrefix: 'gachawheel', defaultPalette: 'shibuya' });
    const ctx = {
      localStorage: { getItem: k => (k in stored ? stored[k] : null) },
      navigator: { userAgent },
      window: { matchMedia: () => ({ matches: true }) },
      document: {
        documentElement: {
          style: {},
          classList: {
            add: (...cs) => cs.forEach(c => classes.add(c)),
            remove: (...cs) => cs.forEach(c => classes.delete(c)),
            toggle: (c, force) => (force ? classes.add(c) : classes.delete(c))
          }
        }
      }
    };
    vm.runInNewContext(script, ctx);
    return Array.from(classes);
  }

  const androidDefault = runBootScript('Mozilla/5.0 (Linux; Android 14; Pixel 8)');
  assert.ok(androidDefault.includes('palette-system'), `Expected palette-system on Android, got ${androidDefault}`);
  assert.ok(androidDefault.includes('style-material'));

  const androidSaved = runBootScript('Mozilla/5.0 (Linux; Android 14; Pixel 8)', { gachawheel_palette: 'crimson' });
  assert.ok(androidSaved.includes('palette-crimson'));

  const desktopMac = runBootScript('Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0)');
  assert.ok(desktopMac.includes('palette-shibuya'));
  assert.ok(desktopMac.includes('style-glass'));
});

test('all package.json entrypoints and TypeScript declaration paths exist inside dist/', () => {
  for (const pkgName of ['theme', 'logger', 'ui']) {
    const pkgDir = path.resolve(__dirname, '../../', pkgName);
    const pkgJson = JSON.parse(fs.readFileSync(path.join(pkgDir, 'package.json'), 'utf8'));
    for (const field of ['main', 'module', 'types']) {
      assert.ok(pkgJson[field]?.startsWith('./dist/'), `${pkgName} ${field} must point into ./dist/`);
      assert.equal(fs.existsSync(path.join(pkgDir, pkgJson[field])), true, `Missing ${pkgName}/${pkgJson[field]}`);
    }
    for (const [subpath, target] of Object.entries(pkgJson.exports || {})) {
      if (typeof target === 'string') {
        assert.equal(fs.existsSync(path.join(pkgDir, target)), true, `Missing ${pkgName} export ${subpath} -> ${target}`);
      } else {
        for (const [cond, rel] of Object.entries(target)) {
          assert.ok(rel.startsWith('./dist/'), `${pkgName} exports[${subpath}].${cond} must point into ./dist/`);
          assert.equal(fs.existsSync(path.join(pkgDir, rel)), true, `Missing ${pkgName} exports[${subpath}].${cond} -> ${rel}`);
        }
      }
    }
  }
});
