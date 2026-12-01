import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import postcss from 'postcss';
import tailwindcss from 'tailwindcss';
import { VALID_PALETTES, clampMonetRgbForTheme } from '../dist/index.mjs';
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

test('tailwind preset registers component classes in Tailwind components layer so utilities override cleanly', () => {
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
});

test('clampMonetRgbForTheme guarantees dark text contrast in light mode and light luminance in dark mode', () => {
  const light = clampMonetRgbForTheme(245, 220, 120, false);
  assert.equal(light.onPrimary, '#ffffff');
  const dark = clampMonetRgbForTheme(30, 20, 60, true);
  assert.ok(dark.prB > 60);
});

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
