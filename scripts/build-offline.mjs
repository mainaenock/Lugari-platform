import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const out = fileURLToPath(new URL('../out/', import.meta.url));
const template = readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8');
const files = readdirSync(out, { recursive: true, withFileTypes: true })
  .filter(file => file.isFile())
  .map(file => '/' + join(file.parentPath, file.name).slice(out.length).split(sep).join('/'))
  .sort();

const assets = [];
const photos = [];
const pages = {};
const version = createHash('sha256').update(template);
const privatePath = /^\/(?:account|admin|superadmin|portal|sign-in|register|report\/status|404|_not-found)\//;

for (const path of files) {
  if (privatePath.test(path)) continue;
  const file = join(out, path);
  if (path.endsWith('/index.html') || path.endsWith('.txt') && path !== '/robots.txt') {
    pages[path.replace(/index\.html$/, '')] = readFileSync(file, 'utf8');
  } else if (path.startsWith('/media/') && path.endsWith('-480.webp')) {
    photos.push(path);
  } else if (path.startsWith('/_next/static/') || path.startsWith('/brand/') ||
    ['/mark.svg', '/manifest.webmanifest', '/icon-192.png', '/icon-512.png'].includes(path)) {
    assets.push(path);
  }
}

if (!pages['/'] || !pages['/search/'] || !pages['/offline/']) throw new Error('Incomplete offline export');
pages['/offline.html'] = readFileSync(join(out, 'offline.html'), 'utf8');

// Group identical page formats together to compress repeated navigation and layout data.
const entries = Object.entries(pages).sort(([a], [b]) => a.split('/').pop().localeCompare(b.split('/').pop()));
const bundle = gzipSync(JSON.stringify(Object.fromEntries(entries)), { level: 9 });
const digest = createHash('sha256').update(bundle);
const integrity = 'sha256-' + digest.digest('base64');
for (const path of [...assets, ...photos]) version.update(path).update(readFileSync(join(out, path)));
const id = version.update(bundle).digest('hex').slice(0, 20);
const build = { version: id, pages: '/offline-' + id + '.bin', integrity, assets, photos };
writeFileSync(join(out, build.pages), bundle);
writeFileSync(join(out, 'sw.js'), 'const OFFLINE_BUILD = ' + JSON.stringify(build) + ';\n' + template);
console.log('Offline directory:', Object.keys(pages).filter(path => path.endsWith('/')).length, 'pages,', Math.round(bundle.length / 1024), 'KiB compressed');
