import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, cpSync, mkdirSync, existsSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';

const rootDir = process.cwd();
const distDir = resolve(rootDir, 'dist');
const distFirefoxDir = resolve(rootDir, 'dist-firefox');
const targetBrowser = process.env.TARGET_BROWSER || 'all';

console.log('1. Generating icons...');
const iconRes = spawnSync('bun', ['run', 'scripts/generate-icons.ts'], { stdio: 'inherit' });
if (iconRes.status !== 0) process.exit(1);

console.log('2. Building UI pages (Popup & App)...');
const viteRes = spawnSync('bun', ['x', 'vite', 'build'], { stdio: 'inherit' });
if (viteRes.status !== 0) process.exit(1);

console.log('3. Bundling self-contained content and background scripts with Bun...');
const contentRes = spawnSync('bun', [
  'build',
  'src/content/index.ts',
  '--outfile',
  'dist/content/index.js',
  '--target',
  'browser',
  '--minify',
], { stdio: 'inherit' });
if (contentRes.status !== 0) process.exit(1);

const bgRes = spawnSync('bun', [
  'build',
  'src/background/index.ts',
  '--outfile',
  'dist/background/index.js',
  '--target',
  'browser',
  '--minify',
], { stdio: 'inherit' });
if (bgRes.status !== 0) process.exit(1);

console.log('4. Generating cross-browser manifests...');
const manifestPath = resolve(distDir, 'manifest.json');
if (existsSync(manifestPath)) {
  const rawManifest = JSON.parse(readFileSync(manifestPath, 'utf-8'));

  // Firefox MV3 manifest specification
  const { side_panel, ...restManifest } = rawManifest;
  const firefoxPermissions = (rawManifest.permissions || []).filter((p: string) => p !== 'sidePanel');

  const firefoxManifest = {
    ...restManifest,
    permissions: firefoxPermissions,
    background: {
      scripts: ['background/index.js'],
      type: 'module',
    },
    sidebar_action: {
      default_panel: 'app/index.html',
      default_title: 'ScreenGuide Studio',
      default_icon: 'icons/icon-48.png',
    },
    browser_specific_settings: {
      gecko: {
        id: 'screen-guide@extension.local',
        strict_min_version: '109.0',
      },
    },
  };

  if (targetBrowser === 'firefox') {
    writeFileSync(manifestPath, JSON.stringify(firefoxManifest, null, 2));
    console.log('✓ Configured dist/ directly for Firefox MV3 (Sidebar ready)');
  } else {
    // Generate both dist/ (Chrome) and dist-firefox/ (Firefox)
    mkdirSync(distFirefoxDir, { recursive: true });
    cpSync(distDir, distFirefoxDir, { recursive: true });
    writeFileSync(
      resolve(distFirefoxDir, 'manifest.json'),
      JSON.stringify(firefoxManifest, null, 2)
    );
    console.log('✓ Generated dist/ (Chrome) and dist-firefox/ (Firefox)');
  }
}

console.log('🎉 Build complete!');
