// Browser checks for the NeuroKare booking page. Everything outside the local
// server is intercepted: FormSubmit is answered by a mock (nothing is ever
// sent) and any other host is aborted. Fonts are self-hosted, so any font or
// font-stylesheet request that leaves the local server fails the test.
// The answers used here are synthetic.
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const FORM_HOST = 'formsubmit.co';

function isoDaysAhead(days) {
  const d = new Date(Date.now() + days * 86_400_000);
  return d.toLocaleDateString('en-CA', { timeZone: 'America/Chicago' });
}

test.beforeEach(async ({ context, page }, testInfo) => {
  testInfo.posts = [];
  testInfo.pageErrors = [];
  testInfo.consoleErrors = [];
  testInfo.remoteFontRequests = [];
  page.on('request', request => {
    const url = new URL(request.url());
    const fontLike = request.resourceType() === 'font' || /\.(woff2?|ttf|otf|eot)(\?|$)/i.test(url.pathname) || /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
    if (fontLike && url.hostname !== '127.0.0.1') testInfo.remoteFontRequests.push(url.href);
  });
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.hostname === '127.0.0.1') return route.continue();
    if (url.hostname === FORM_HOST) {
      testInfo.posts.push({ method: route.request().method(), url: url.href, headers: route.request().headers(), body: route.request().postData() });
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: 'true', message: 'mocked' }) });
    }
    return route.abort('blockedbyclient');
  });
  // window.print() would open a dialog; record calls instead.
  await context.addInitScript(() => {
    window.__printCalls = 0;
    window.print = () => { window.__printCalls += 1; };
  });
  page.on('pageerror', error => testInfo.pageErrors.push(String(error)));
  page.on('console', message => { if (message.type() === 'error') testInfo.consoleErrors.push(message.text()); });
});

test.afterEach(async ({}, testInfo) => {
  expect(testInfo.pageErrors, 'uncaught page errors').toEqual([]);
  expect(testInfo.consoleErrors, 'console errors').toEqual([]);
  expect(testInfo.remoteFontRequests, 'font requests that left the local server').toEqual([]);
});

test('page renders with artwork, guided steps and no external sends', async ({ page }, testInfo) => {
  await page.goto('/neuroKare/');
  await expect(page).toHaveTitle(/NeuroKare/);
  const art = page.locator('img[src*="lotus-fire-water"]').first();
  await expect(art).toBeVisible();
  expect(await art.evaluate(img => img.complete && img.naturalWidth > 0)).toBe(true);
  await expect(page.locator('details.booking-step')).toHaveCount(7);
  await expect(page.locator('#booking-step-1')).toHaveAttribute('open', '');
  await expect(page.locator('#printPlan')).toBeHidden();
  expect(testInfo.posts).toEqual([]);
});

test('self-hosted fonts load from ./fonts/ and nothing else', async ({ page }) => {
  const fontResponses = [];
  page.on('response', response => { if (response.request().resourceType() === 'font') fontResponses.push({ url: response.url(), status: response.status() }); });
  await page.goto('/neuroKare/');
  await page.evaluate(() => document.fonts.ready);
  const loaded = await page.evaluate(() => [...document.fonts].filter(f => f.status === 'loaded').map(f => `${f.family.replace(/["']/g, '')} ${f.weight} ${f.style}`));
  for (const face of ['Cormorant Garamond 400 normal', 'Cormorant Garamond 400 italic', 'Syncopate 400 normal', 'Outfit 400 normal']) {
    expect(loaded, `${face} should load`).toContain(face);
  }
  expect(fontResponses.length).toBeGreaterThan(0);
  for (const r of fontResponses) {
    expect(r.url).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/neuroKare\/fonts\/[a-z-]+-latin-\d{3}-(normal|italic)\.woff2$/);
    expect(r.status).toBe(200);
  }
  expect(await page.locator('link[href*="fonts.googleapis"], link[href*="fonts.gstatic"]').count()).toBe(0);
});

test('fill, review, print plan, then send exactly one mocked request', async ({ page }, testInfo) => {
  await page.goto('/neuroKare/');

  // 1. About you
  await page.fill('#name', 'Example Athlete');
  await page.fill('#email', 'athlete@example.com');
  await page.getByRole('button', { name: 'Continue to your visit & timing' }).click();
  // 2. Visit & timing
  await expect(page.locator('#booking-step-2')).toHaveAttribute('open', '');
  await page.getByRole('button', { name: 'Weekdays' }).click();
  await page.getByRole('button', { name: 'Evenings' }).click();
  await page.fill('#date1', isoDaysAhead(14));
  await page.getByRole('button', { name: 'Continue to focus & pressure' }).click();
  // 3–4. Optional customization: keep the defaults
  await page.getByRole('button', { name: 'Continue to atmosphere' }).click();
  await page.getByRole('button', { name: 'Continue to comfort & setup' }).click();
  // 5. Comfort & setup
  await page.locator('#booking-step-5').getByText('Stay clothed').click();
  await page.getByRole('button', { name: 'Continue to health check' }).click();
  // 6. Health check (optional)
  await page.getByRole('button', { name: 'Continue to review & prepare' }).click();
  // 7. Agreements
  const step7 = page.locator('#booking-step-7');
  for (const name of ['ack1', 'ack2', 'ack3', 'ackDelivery']) await step7.locator(`input[name="${name}"]`).check();
  await page.locator('#submitBtn').click();

  // Review: visible, nothing sent.
  await expect(page.locator('#done')).toBeVisible();
  await expect(page.locator('#doneTitle')).toHaveText('Ready when you are, Example.');
  await expect(page.locator('#doneMsg')).toContainText('Nothing has been sent yet');
  await expect(page.locator('#summary')).toContainText('Example Athlete');
  expect(testInfo.posts).toHaveLength(0);

  // The browser's own Print still prints the page, not the plan.
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('main')).toBeVisible();
  await expect(page.locator('#printPlan')).toBeHidden();

  // "Print or save as PDF" swaps in the plan, then clears it after printing.
  await page.emulateMedia({ media: 'screen' });
  await page.locator('#printBtn').click();
  expect(await page.evaluate(() => window.__printCalls)).toBe(1);
  await expect(page.locator('html')).toHaveClass(/printing-plan/);
  const plan = page.locator('#printPlan');
  await expect(plan.locator('h1')).toHaveText('Prepared for Example Athlete');
  await expect(plan.locator('.print-meta')).toContainText('Not sent yet');
  await expect(plan.locator('h2')).toContainText(['About you', 'Visit & timing', 'Focus & pressure', 'Atmosphere', 'Comfort & boundaries', 'Health check', 'Agreements']);
  await page.emulateMedia({ media: 'print' });
  await expect(plan).toBeVisible();
  await expect(page.locator('main')).toBeHidden();
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  await expect(page.locator('html')).not.toHaveClass(/printing-plan/);
  await expect(plan).toBeEmpty();
  await page.emulateMedia({ media: 'screen' });

  // Send the reviewed snapshot: one POST to the mocked provider.
  await page.locator('#sendReviewedBtn').click();
  await expect(page.locator('#doneTitle')).toHaveText('Your request is on its way.');
  await expect(page.locator('#doneMsg')).toContainText('Your time is not booked yet');
  await expect(page.locator('#sendReviewedBtn')).toBeHidden();
  await page.waitForTimeout(300);
  expect(testInfo.posts).toHaveLength(1);
  const [post] = testInfo.posts;
  expect(post.method).toBe('POST');
  expect(new URL(post.url).hostname).toBe(FORM_HOST);
  expect(post.headers['content-type']).toContain('application/json');
  const body = JSON.parse(post.body);
  expect(body.name).toBe('Example Athlete');
  expect(body.email).toBe('athlete@example.com');
  expect(body._url).toBe('https://knr315.github.io/skills-github-pages/neuroKare/');
  expect(JSON.parse(body['Complete record']).agreements.emailDelivery).toBe(true);

  // The printed plan now reports the honest post-send status.
  await page.locator('#printBtn').click();
  await expect(plan.locator('.print-meta')).toContainText('Request sent; time not yet confirmed');
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  expect(testInfo.posts).toHaveLength(1);
});

test('old Spin Diesel address redirects and keeps query and hash', async ({ page }) => {
  await page.goto('/spin-diesel-recovery/?utm_source=flyer&ref=a%20b#booking-survey');
  await page.waitForURL('**/neuroKare/**');
  const url = new URL(page.url());
  expect(url.pathname).toBe('/neuroKare/');
  expect(url.search).toBe('?utm_source=flyer&ref=a%20b');
  expect(url.hash).toBe('#booking-survey');
  await expect(page.locator('#booking-survey')).toBeVisible();
});

test('science panel is collapsed, cites real reviews and says it is not medical advice', async ({ page }) => {
  await page.goto('/neuroKare/');
  const panel = page.locator('#science details.science-panel');
  await expect(panel).not.toHaveAttribute('open', '');
  await expect(page.getByRole('heading', { level: 2, name: 'Why recovery work' })).toBeVisible();
  await expect(panel.locator('.science-refs')).toBeHidden();
  await panel.locator('summary').click();
  await expect(panel).toHaveAttribute('open', '');
  const refs = panel.locator('.science-refs > li');
  await expect(refs).toHaveCount(4);
  const dois = await panel.locator('.science-refs a[href^="https://doi.org/"]').evaluateAll(links => links.map(a => a.getAttribute('href')));
  expect(dois).toEqual([
    'https://doi.org/10.1136/bmjsem-2019-000614',
    'https://doi.org/10.1007/s40279-015-0420-x',
    'https://doi.org/10.3389/fphys.2018.00403',
    'https://doi.org/10.3390/sports11060110'
  ]);
  await expect(panel.locator('.science-refs a[href*="pubmed.ncbi.nlm.nih.gov"]')).toHaveCount(4);
  for (const link of await panel.locator('.science-refs a').all()) await expect(link).toHaveAttribute('rel', /noopener/);
  // Every in-text marker points at a reference that exists.
  const targets = await panel.locator('sup a').evaluateAll(links => links.map(a => a.getAttribute('href')));
  expect(targets.length).toBeGreaterThan(0);
  for (const target of new Set(targets)) await expect(page.locator(target)).toHaveCount(1);
  await expect(panel.locator('.science-note')).toContainText('not medical advice');
});

// Accessibility: axe-core with the WCAG 2.0/2.1 A and AA rules, run on each
// state a visitor can reach. Exclusions, if any, are listed in AXE_EXCLUDES
// with the reason.
const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];
const AXE_EXCLUDES = [];

async function expectNoAxeViolations(page, state) {
  let builder = new AxeBuilder({ page }).withTags(AXE_TAGS);
  for (const selector of AXE_EXCLUDES) builder = builder.exclude(selector);
  const { violations } = await builder.analyze();
  const report = violations.map(v => `${v.id} (${v.impact}): ${v.help}\n` + v.nodes.map(n => `    ${n.target.join(' ')} ${n.failureSummary.replace(/\s+/g, ' ')}`).join('\n'));
  expect(report, `axe WCAG 2.1 AA violations: ${state}`).toEqual([]);
}

test('axe finds no WCAG 2.1 AA violations at load, in the science panel, on every step and on review', async ({ page }) => {
  await page.goto('/neuroKare/');
  await page.evaluate(() => document.fonts.ready);
  await expectNoAxeViolations(page, 'page at load');

  await page.locator('#science details.science-panel summary').click();
  await expect(page.locator('#science details.science-panel')).toHaveAttribute('open', '');
  await expectNoAxeViolations(page, 'science panel open');

  await page.fill('#name', 'Example Athlete');
  await page.fill('#email', 'athlete@example.com');
  const continues = [
    'Continue to your visit & timing',
    'Continue to focus & pressure',
    'Continue to atmosphere',
    'Continue to comfort & setup',
    'Continue to health check',
    'Continue to review & prepare'
  ];
  for (let step = 1; step <= 7; step += 1) {
    await expect(page.locator(`#booking-step-${step}`)).toHaveAttribute('open', '');
    await expectNoAxeViolations(page, `booking step ${step}`);
    if (step === 2) {
      await page.getByRole('button', { name: 'Weekdays' }).click();
      await page.getByRole('button', { name: 'Evenings' }).click();
      await page.fill('#date1', isoDaysAhead(14));
    }
    if (step === 5) await page.locator('#booking-step-5').getByText('Stay clothed').click();
    if (step < 7) await page.getByRole('button', { name: continues[step - 1] }).click();
  }
  const step7 = page.locator('#booking-step-7');
  for (const name of ['ack1', 'ack2', 'ack3', 'ackDelivery']) await step7.locator(`input[name="${name}"]`).check();
  await page.locator('#submitBtn').click();
  await expect(page.locator('#done')).toBeVisible();
  await expectNoAxeViolations(page, 'review panel');
});
