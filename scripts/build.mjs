#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

async function buildBundle({ pkgDir, entry, outBase, external = [], unwrapDefaultCjs = false }) {
  const entryPath = path.join(pkgDir, entry);
  const outDir = path.join(pkgDir, 'dist');
  fs.mkdirSync(path.dirname(path.join(outDir, outBase)), { recursive: true });

  const shared = {
    entryPoints: [entryPath],
    bundle: true,
    platform: pkgDir.endsWith('logger') ? 'node' : 'neutral',
    target: ['node22', 'es2022'],
    jsx: 'automatic',
    sourcemap: true,
    external,
    logLevel: 'info',
  };

  await esbuild.build({
    ...shared,
    format: 'esm',
    outfile: path.join(outDir, `${outBase}.mjs`),
    outExtension: { '.js': '.mjs' },
  });

  await esbuild.build({
    ...shared,
    format: 'cjs',
    outfile: path.join(outDir, `${outBase}.cjs`),
    outExtension: { '.js': '.cjs' },
    ...(unwrapDefaultCjs
      ? {
          footer: {
            js: 'if (module.exports && module.exports.default && Object.keys(module.exports).length === 1) module.exports = module.exports.default;',
          },
        }
      : {}),
  });
}

async function main() {
  // 1. @locklabs/theme
  const themeDir = path.join(rootDir, 'packages/theme');
  fs.rmSync(path.join(themeDir, 'dist'), { recursive: true, force: true });
  await buildBundle({
    pkgDir: themeDir,
    entry: 'src/index.js',
    outBase: 'index',
    external: ['react', 'react-dom'],
  });
  await buildBundle({
    pkgDir: themeDir,
    entry: 'src/antiFoucScript.js',
    outBase: 'anti-fouc',
    external: [],
  });
  await buildBundle({
    pkgDir: themeDir,
    entry: 'src/tailwind-preset.js',
    outBase: 'tailwind-preset',
    external: [],
    unwrapDefaultCjs: true,
  });
  fs.copyFileSync(path.join(themeDir, 'src/tokens.css'), path.join(themeDir, 'dist/tokens.css'));
  fs.copyFileSync(path.join(themeDir, 'src/index.d.ts'), path.join(themeDir, 'dist/index.d.ts'));
  fs.copyFileSync(path.join(themeDir, 'src/antiFoucScript.d.ts'), path.join(themeDir, 'dist/anti-fouc.d.ts'));
  fs.copyFileSync(path.join(themeDir, 'src/tailwind-preset.d.ts'), path.join(themeDir, 'dist/tailwind-preset.d.ts'));

  // 2. @locklabs/logger
  const loggerDir = path.join(rootDir, 'packages/logger');
  fs.rmSync(path.join(loggerDir, 'dist'), { recursive: true, force: true });
  await buildBundle({
    pkgDir: loggerDir,
    entry: 'src/index.js',
    outBase: 'index',
    external: ['pino', 'pino-http', 'pino-pretty', 'express', 'sequelize', 'socket.io'],
  });
  fs.copyFileSync(path.join(loggerDir, 'src/index.d.ts'), path.join(loggerDir, 'dist/index.d.ts'));

  // 3. @locklabs/ui
  const uiDir = path.join(rootDir, 'packages/ui');
  fs.rmSync(path.join(uiDir, 'dist'), { recursive: true, force: true });
  await buildBundle({
    pkgDir: uiDir,
    entry: 'src/index.js',
    outBase: 'index',
    external: ['react', 'react-dom', 'lucide-react', '@locklabs/theme'],
  });
  await buildBundle({
    pkgDir: uiDir,
    entry: 'src/testing/shellContract.js',
    outBase: 'testing/shellContract',
    external: ['@playwright/test', '@axe-core/playwright'],
  });
  fs.copyFileSync(path.join(uiDir, 'src/index.d.ts'), path.join(uiDir, 'dist/index.d.ts'));
  fs.copyFileSync(path.join(uiDir, 'src/testing/shellContract.d.ts'), path.join(uiDir, 'dist/testing/shellContract.d.ts'));

  console.log('✅ Built @locklabs/theme, @locklabs/logger, and @locklabs/ui');
}

main().catch(err => {
  console.error('❌ Build failed:', err);
  process.exit(1);
});
