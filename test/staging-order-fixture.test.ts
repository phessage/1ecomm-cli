import test from 'node:test';
import assert from 'node:assert/strict';
import { loadStagingOrderFixture, parseStagingOrderFixture } from '../e2e/staging/staging-order-fixture.ts';

const fixture = {
  storefrontOrigin: 'http://127.0.0.1:4174',
  apiCommit: 'a'.repeat(40),
  storeId: '00000000-0000-0000-0000-000000000001',
  applicationId: '00000000-0000-4000-8000-000000000002',
  orderNumber: 'E2E-EXAMPLE',
  checkoutEmail: 'guest@example.invalid',
  expectedStatus: 'delivered',
};

test('staging order fixture requires an exact browser origin and target identities', () => {
  assert.deepEqual(parseStagingOrderFixture(fixture), fixture);
  for (const storefrontOrigin of ['https://example.com', 'http://127.0.0.1', 'http://127.0.0.1:4174/orders']) {
    assert.throws(() => parseStagingOrderFixture({ ...fixture, storefrontOrigin }), /HTTP loopback origin/);
  }
  assert.throws(() => parseStagingOrderFixture({ ...fixture, apiCommit: 'main' }), /build commit/);
  assert.throws(() => parseStagingOrderFixture({ ...fixture, applicationId: 'raw-key' }), /application UUID/);
});

test('staging order fixture rejects missing or unusable fixture data', () => {
  assert.throws(() => loadStagingOrderFixture(''), /E2E_STAGING_ORDER_FIXTURE/);
  assert.throws(() => parseStagingOrderFixture([]), /JSON object/);
  assert.throws(() => parseStagingOrderFixture({ ...fixture, expectedStatus: '' }), /expectedStatus/);
  assert.throws(() => parseStagingOrderFixture({ ...fixture, checkoutEmail: 'invalid' }), /valid checkout email/);
});
