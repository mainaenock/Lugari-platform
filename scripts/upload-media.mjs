import { execFile } from 'node:child_process';
import { readdir, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const [bucket] = process.argv.slice(2);
if (!bucket || !/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(bucket)) {
  throw new Error('Run npm run media:upload -- <bucket-name>');
}

const root = fileURLToPath(new URL('../', import.meta.url));
const media = join(root, 'public', 'media');
const wrangler = join(root, 'node_modules', 'wrangler', 'bin', 'wrangler.js');
const run = promisify(execFile);
const files = (await readdir(media, { withFileTypes: true }))
  .filter(entry => entry.isFile() && /^[a-z0-9]+(?:-[a-z0-9]+)*\.webp$/.test(entry.name))
  .map(entry => entry.name)
  .sort();
if (files.length === 0) throw new Error('No WebP files found in public/media');

async function upload(name) {
  const source = join(media, name);
  await run(process.execPath, [
    wrangler, 'r2', 'object', 'put', bucket + '/media/' + name,
    '--remote', '--file', source, '--content-type', 'image/webp',
    '--cache-control', 'public, max-age=86400',
  ], { cwd: root });
  const { size } = await stat(source);
  console.log('Uploaded ' + name + ' (' + size + ' bytes)');
  return size;
}

const failed = [];
let total = 0;
for (let offset = 0; offset < files.length; offset += 4) {
  const batch = files.slice(offset, offset + 4);
  const results = await Promise.allSettled(batch.map(upload));
  for (const [index, result] of results.entries()) {
    if (result.status === 'fulfilled') {
      total += result.value;
    } else {
      failed.push(batch[index]);
      console.error(result.reason.stderr || result.reason.message);
    }
  }
}
if (failed.length) throw new Error('Upload failed for ' + failed.join(', '));
console.log('Uploaded ' + files.length + ' WebP files to ' + bucket + ' (' + total + ' bytes).');
