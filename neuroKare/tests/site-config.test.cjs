// Static checks on how the page is published: fonts are self-hosted and the
// Jekyll exclude list hides tooling without hiding anything the page loads.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..', '..');
const html = fs.readFileSync(path.join(root, 'neuroKare', 'index.html'), 'utf8');
const config = fs.readFileSync(path.join(root, '_config.yml'), 'utf8');
const excludes = (config.match(/^exclude:\n((?:\s+- .*\n?)+)/m) || [, ''])[1]
  .split('\n').map(line => line.replace(/^\s+- /, '').trim()).filter(Boolean);

test('no third-party font hosts are referenced', () => {
  for (const file of ['index.html', 'design.css', 'base.css', 'tailwind.css', 'fonts/fonts.css']) {
    const text = fs.readFileSync(path.join(root, 'neuroKare', file), 'utf8');
    assert.doesNotMatch(text, /fonts\.(googleapis|gstatic)\.com/, file);
  }
});

test('every @font-face points at a committed woff2 with swap', () => {
  const css = fs.readFileSync(path.join(root, 'neuroKare', 'fonts', 'fonts.css'), 'utf8');
  const faces = css.match(/@font-face\{[^}]*\}/g) || [];
  assert.ok(faces.length >= 11);
  for (const face of faces) {
    assert.match(face, /font-display:swap/);
    const file = face.match(/url\(\.\/([^)]+\.woff2)\)/)[1];
    assert.ok(fs.statSync(path.join(root, 'neuroKare', 'fonts', file)).size > 1000, file);
  }
  for (const licence of ['LICENSE-CormorantGaramond-OFL.txt', 'LICENSE-Outfit-OFL.txt', 'LICENSE-Syncopate-Apache-2.0.txt']) {
    assert.ok(fs.existsSync(path.join(root, 'neuroKare', 'fonts', licence)), licence);
  }
});

test('Jekyll exclude keeps the defaults and hides tooling', () => {
  for (const entry of ['Gemfile', 'Gemfile.lock', 'node_modules', 'vendor/bundle/', 'vendor/cache/', 'vendor/gems/', 'vendor/ruby/',
    'package.json', 'package-lock.json', 'playwright.config.mjs', 'neuroKare/tests/', 'neuroKare/tailwind/']) {
    assert.ok(excludes.includes(entry), `exclude should list ${entry}`);
  }
});

test('no exclude entry swallows a file the page loads', () => {
  // Jekyll also excludes by path prefix, so "neuroKare/tailwind" would hide tailwind.css.
  const local = [...html.matchAll(/(?:href|src)="\.\/([^"?#]+)/g)].map(m => `neuroKare/${m[1]}`);
  assert.ok(local.includes('neuroKare/tailwind.css'));
  for (const file of local) {
    for (const entry of excludes) assert.ok(!file.startsWith(entry), `${entry} would hide ${file}`);
  }
});
