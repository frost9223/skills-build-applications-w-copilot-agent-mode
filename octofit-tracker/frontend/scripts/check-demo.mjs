import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { preview } from 'vite';

const server = await preview({
  configFile: false,
  root: fileURLToPath(new URL('../', import.meta.url)),
  base: './',
  build: { outDir: 'dist-demo' },
  preview: { host: '127.0.0.1', port: 0 },
});

try {
  const origin = `http://127.0.0.1:${server.httpServer.address().port}`;
  const browser = await chromium.launch(process.env.CHROME_PATH
    ? { executablePath: process.env.CHROME_PATH }
    : { channel: 'chrome' });
  try {
    const context = await browser.newContext({ locale: 'en-US', serviceWorkers: 'block' });
    context.setDefaultTimeout(10_000);
    const problems = [];
    context.on('weberror', event => problems.push(event.error().message));
    await context.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin === origin && !/^\/api(?:\/|$)/.test(url.pathname)) return route.continue();
      problems.push(`Unexpected request: ${url.href}`);
      return route.abort();
    });

    async function openActivities() {
      const page = await context.newPage();
      await page.goto(`${origin}/#/activities`);
      await page.getByText(/sample data/i).first().waitFor();
      await page.locator('.log tbody tr').first().waitFor();
      return page;
    }

    const minutes = page => page.locator('.summary dd').first();
    const expectTotal = (page, total) =>
      minutes(page).and(page.getByText(total.toLocaleString('en-US'), { exact: true })).waitFor();
    const page = await openActivities();
    const initial = Number((await minutes(page).innerText()).replaceAll(',', ''));
    assert.ok(initial > 0, 'Expected seeded activity minutes');
    await page.getByRole('button', { name: 'Log activity' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Minutes').fill('17');
    await dialog.getByRole('button', { name: 'Log activity' }).click();
    await expectTotal(page, initial + 17);

    const otherTab = await openActivities();
    await expectTotal(otherTab, initial);
    await expectTotal(page, initial + 17);
    await page.getByRole('button', { name: 'Reset demo' }).click();
    await expectTotal(page, initial);
    assert.deepEqual(problems, []);
    console.log('Demo passed: seeded activities, logging, tab isolation, reset and local requests only.');
  } finally {
    await browser.close();
  }
} finally {
  await server.close();
}
