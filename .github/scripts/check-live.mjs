import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';

const origin = 'https://menteclara.world';
const browser = await chromium.launch({ channel: 'chrome' });
async function verifyBrowser() {
  const page = await browser.newPage();
  page.setDefaultTimeout(15000);
  const login = await page.goto(origin + '/login', { waitUntil: 'domcontentloaded' });
  assert.ok(login, 'Missing login response');
  const headers = login.headers();
  console.log('/login', login.status(), headers['cf-ray'], headers['cf-mitigated']);
  if (login.status() === 403 && headers['cf-mitigated'] === 'challenge') {
    console.warn(
      '::warning::Cloudflare challenged the GitHub runner on /login. The authenticated live Worker check is mandatory.',
    );
    return;
  }
  assert.equal(login.status(), 200);
  assert.equal(new URL(page.url()).origin, origin);
  await page.locator('input[type="password"]').first().waitFor({ state: 'visible' });
  await page
    .getByRole('button', { name: /Iniciar sesión/i })
    .first()
    .waitFor();

  const csrf = await page.evaluate(async () => {
    const response = await fetch('/api/v1/auth/csrf', { cache: 'no-store', redirect: 'error' });
    const data = response.ok ? await response.json() : null;
    return {
      status: response.status,
      valid: typeof data?.csrfToken === 'string' && data.csrfToken.length >= 16,
      ray: response.headers.get('cf-ray'),
      mitigation: response.headers.get('cf-mitigated'),
    };
  });
  console.log('/api/v1/auth/csrf', csrf.status, csrf.ray, csrf.mitigation);
  if (csrf.status === 403 && csrf.mitigation === 'challenge') {
    console.warn(
      '::warning::Cloudflare challenged the GitHub runner on CSRF. The authenticated live Worker check is mandatory.',
    );
    return;
  }
  assert.equal(csrf.status, 200);
  assert.ok(csrf.valid, 'Missing session token');
  const cookies = await page.context().cookies(origin);
  assert.ok(cookies.some((c) => c.name === 'mc_csrf_sid' && c.secure && c.httpOnly));
}

try {
  await verifyBrowser();
} finally {
  await browser.close();
}
