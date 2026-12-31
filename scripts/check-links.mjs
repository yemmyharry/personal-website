import {readdir, readFile} from 'node:fs/promises';
import {resolve} from 'node:path';

const root = resolve(import.meta.dirname, '..');
const urls = new Set();

async function walk(dir) {
  for (const entry of await readdir(dir, {withFileTypes: true})) {
    if (entry.name.startsWith('.') || ['assets', 'docs', 'node_modules'].includes(entry.name)) continue;
    const p = resolve(dir, entry.name);
    if (entry.isDirectory()) await walk(p);
    else if (entry.name.endsWith('.html') && !entry.name.startsWith('google')) {
      const html = await readFile(p, 'utf8');
      for (const m of html.matchAll(/href="(https?:\/\/[^"]+)"/g)) {
        const u = m[1].replaceAll('&amp;', '&');
        if (u.startsWith('https://yemmyharry.is-a.dev')) continue;
        urls.add(u);
      }
    }
  }
}

await walk(root);
const list = [...urls].sort();
console.log(`Checking ${list.length} unique external URLs...`);

const results = await Promise.all(
  list.map(async (url) => {
    try {
      const res = await fetch(url, {
        method: 'HEAD',
        redirect: 'follow',
        signal: AbortSignal.timeout(10000),
        headers: {'User-Agent': 'yemmyharry-portfolio-link-check/1.0'},
      });
      if (res.status === 405 || res.status === 403) {
        const get = await fetch(url, {
          method: 'GET',
          redirect: 'follow',
          signal: AbortSignal.timeout(10000),
          headers: {'User-Agent': 'yemmyharry-portfolio-link-check/1.0'},
        });
        return {url, status: get.status, ok: get.ok || [401, 403, 429, 999].includes(get.status)};
      }
      return {url, status: res.status, ok: res.ok || [401, 403, 429, 999].includes(res.status)};
    } catch (err) {
      return {url, status: err.message, ok: false};
    }
  }),
);

let failed = 0;
for (const r of results) {
  const icon = r.ok ? 'OK  ' : 'FAIL';
  if (!r.ok) failed++;
  console.log(`${icon} ${r.status} ${r.url}`);
}

if (failed) {
  console.error(`\n${failed} external link(s) failed.`);
  process.exit(1);
}
console.log('\nAll external links reachable.');
