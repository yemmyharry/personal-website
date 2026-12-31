// Optional Playwright smoke check for layout, themes, palettes, and keyboard flows.
// Run: npm install --no-save playwright && npx playwright install chromium && npm run test:e2e
import assert from 'node:assert/strict';
import http from 'node:http';
import {readFile, stat} from 'node:fs/promises';
import {resolve, extname} from 'node:path';

let chromium;
try {
  ({chromium} = await import('playwright'));
} catch {
  console.error('Playwright is not installed. Run:\n  npm install --no-save playwright && npx playwright install chromium\n  npm run test:e2e');
  process.exit(1);
}

const root = resolve(import.meta.dirname, '..');
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.pdf': 'application/pdf',
  '.xml': 'application/xml',
  '.txt': 'text/plain',
};

const server = http.createServer(async (req, res) => {
  const clean = (req.url || '/').split('?')[0];
  let filePath = resolve(root, '.' + clean);
  try {
    if ((await stat(filePath)).isDirectory()) filePath = resolve(filePath, 'index.html');
    const data = await readFile(filePath);
    res.writeHead(200, {'Content-Type': mime[extname(filePath)] || 'application/octet-stream'});
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end('Not found');
  }
});

await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch();

try {
  for (const vp of [{width: 1440, height: 900, name: 'desktop'}, {width: 375, height: 812, name: 'mobile'}]) {
    const context = await browser.newContext({viewport: vp});
    const page = await context.newPage();
    for (const route of ['/', '/frontend/', '/backend/', '/bitcoin/', '/resume/']) {
      await page.goto(base + route, {waitUntil: 'networkidle'});
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      assert.equal(overflow, false, `${vp.name} ${route}: horizontal overflow`);
      for (const theme of ['dark', 'light']) {
        await page.evaluate((t) => { document.documentElement.dataset.theme = t; }, theme);
        const h1Visible = await page.locator('h1').isVisible();
        assert.equal(h1Visible, true, `${vp.name} ${route} (${theme}): h1 visible`);
      }
      if (route === '/' && vp.name === 'desktop') {
        for (const palette of ['sage', 'blue', 'peach']) {
          await page.evaluate((p) => { document.documentElement.dataset.palette = p; }, palette);
          const bg = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--accent').trim());
          assert.ok(bg, `palette ${palette}: --accent set`);
        }
        // Keyboard interaction on payment lab
        const firstScenario = page.locator('[data-scenario="success"]');
        await firstScenario.focus();
        await page.keyboard.press('Enter');
        await page.waitForFunction(() => document.getElementById('payments-count')?.textContent === '1');
      }
      if (route === '/frontend/' && vp.name === 'desktop') {
        await page.locator('[data-ui-state="error"]').focus();
        await page.keyboard.press('Enter');
        await page.waitForFunction(() => document.getElementById('ui-state-body')?.textContent?.includes('Couldn’t load'));
      }
    }
    await context.close();
  }
  console.log('Playwright smoke tests passed (desktop + mobile, themes, palettes, keyboard lab checks).');
} finally {
  await browser.close();
  server.close();
}
