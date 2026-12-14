import { expect, test } from '@playwright/test';
import { keyFingerprint, loadStagingOrderFixture, stagingApiOrigin } from './staging-order-fixture.js';

const lookupPath = '/v1/headless/orders/lookup';

test('developer-platform.headless-api.order::vue-guest-lookup-renders-status — Vue shows the persisted status and clears it after a rejected lookup @release', async ({ browser, request }) => {
  const fixture = loadStagingOrderFixture();
  const expectedKeyFingerprint = keyFingerprint(`pk_public_${fixture.applicationId}`);
  const version = await request.get(`${stagingApiOrigin}/version`, { maxRedirects: 0 });
  expect(version.status(), 'staging version endpoint').toBe(200);
  expect((await version.json()).buildCommit, 'staged Service build').toBe(fixture.apiCommit);

  // Start fresh so the starter cannot reuse a cart capability from another run.
  const context = await browser.newContext({ serviceWorkers: 'block' });
  try {
    const bootstrapUrl = `${stagingApiOrigin}/v1/headless/stores/${fixture.storeId}/config`;
    // Admit only scaffold reads and the two staging API calls this case exercises.
    // Fetch without following redirects so neither origin can redirect a request
    // outside this boundary.
    await context.route('**/*', async (route) => {
      const request = route.request();
      const url = request.url();
      const target = new URL(url);
      const method = request.method();
      const scaffoldRead = target.origin === fixture.storefrontOrigin && method === 'GET';
      const bootstrapRead = url === bootstrapUrl && method === 'GET';
      const lookup = url === `${stagingApiOrigin}${lookupPath}` && ['POST', 'OPTIONS'].includes(method);
      if (!scaffoldRead && !bootstrapRead && !lookup) {
        await route.abort();
        return;
      }

      const response = await route.fetch({ maxRedirects: 0, maxRetries: 0 });
      if (response.status() >= 300 && response.status() < 400) {
        await route.abort();
        return;
      }
      await route.fulfill({ response });
    });

    const page = await context.newPage();
    const [bootstrap] = await Promise.all([
      page.waitForResponse((response) => response.url() === bootstrapUrl && response.request().method() === 'GET'),
      page.goto(`${fixture.storefrontOrigin}/orders`),
    ]);
    expect(bootstrap.status(), 'staging storefront bootstrap').toBe(200);
    const { data: config } = await bootstrap.json();
    expect(config.storeId, 'bootstrapped fixture site').toBe(fixture.storeId);
    expect(config.apiUrl, 'bootstrapped API origin').toBe(stagingApiOrigin);
    expect(config.apiVersion).toBe('v1');
    expect(config.capabilities).toContain('orders');
    expect(typeof config.publishableKey, 'bootstrap returns an application key').toBe('string');
    expect(keyFingerprint(config.publishableKey), 'bootstrap key belongs to the provisioned application')
      .toBe(expectedKeyFingerprint);

    await page.getByTestId('lookup-order-number').fill(fixture.orderNumber);
    const result = page.getByTestId('lookup-result');
    const error = page.getByTestId('lookup-error');

    const submit = async (email: string) => {
      await page.getByTestId('lookup-email').fill(email);
      const [response] = await Promise.all([
        page.waitForResponse((candidate) =>
          candidate.url() === `${stagingApiOrigin}${lookupPath}` && candidate.request().method() === 'POST',
        ),
        page.getByTestId('lookup-submit').click(),
      ]);
      const sent = response.request().postDataJSON();
      expect(sent?.orderNumber === fixture.orderNumber && sent?.email === email,
        'lookup sends the intended order and checkout email').toBe(true);
      const sentKey = await response.request().headerValue('x-publishable-key');
      expect(keyFingerprint(sentKey ?? ''), 'lookup request uses the fixture application key')
        .toBe(expectedKeyFingerprint);
      expect(await response.request().headerValue('origin'), 'lookup request browser origin')
        .toBe(fixture.storefrontOrigin);
      return response;
    };

    const success = await submit(fixture.checkoutEmail);
    expect(success.status(), 'fixture lookup').toBe(200);
    const { data: order } = await success.json();
    expect(order.orderNumber === fixture.orderNumber, 'lookup returned the intended fixture order').toBe(true);
    expect(order.status, 'API projection matches independent persisted fixture readback').toBe(fixture.expectedStatus);
    await expect(result.getByText('Status', { exact: true }).locator('xpath=following-sibling::dd'))
      .toHaveText(fixture.expectedStatus);
    await expect(error).toHaveCount(0);

    const wrongEmail = fixture.checkoutEmail.toLowerCase() === 'wrong-fixture@example.invalid'
      ? 'other-fixture@example.invalid' : 'wrong-fixture@example.invalid';
    const rejected = await submit(wrongEmail);
    expect(rejected.status(), 'wrong email lookup').toBe(404);
    await expect(error).toBeVisible();
    await expect(result).toHaveCount(0);
  } finally {
    await context.close();
  }
});
