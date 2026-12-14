import assert from 'node:assert/strict';
import test from 'node:test';
import { stagingTarget, assertBootstrapTarget, stagingApiOrigin } from '../e2e/target.ts';

const siteId = '00000000-0000-4000-8000-000000000001';

test('the full CLI browser matrix requires an explicit staging API and store', () => {
  assert.deepEqual(
    stagingTarget({ E2E_BOOTSTRAP_URL: stagingApiOrigin, E2E_STORE_ID: siteId }),
    { bootstrapUrl: stagingApiOrigin, storeId: siteId },
  );
  for (const value of [
    undefined, '', 'https://api.1ecomm.com', 'http://api.qa.1ecomm.com',
    'https://api.qa.1ecomm.com.example.invalid', `${stagingApiOrigin}/other`,
  ]) {
    assert.throws(() => stagingTarget({ E2E_BOOTSTRAP_URL: value, E2E_STORE_ID: siteId }), /E2E_BOOTSTRAP_URL/);
  }
  for (const value of [undefined, '', 'demo', ` ${siteId}`]) {
    assert.throws(() => stagingTarget({ E2E_BOOTSTRAP_URL: stagingApiOrigin, E2E_STORE_ID: value }), /E2E_STORE_ID/);
  }
});

test('the bootstrap must return the configured site and exact staging API', () => {
  const target = stagingTarget({ E2E_BOOTSTRAP_URL: stagingApiOrigin, E2E_STORE_ID: siteId });
  const config = { storeId: siteId, apiUrl: stagingApiOrigin, apiVersion: 'v1', publishableKey: 'fixture-key', capabilities: ['catalog'] };
  assert.deepEqual(assertBootstrapTarget({ data: config }, target), {
    apiUrl: stagingApiOrigin, apiVersion: 'v1', publishableKey: 'fixture-key', capabilities: ['catalog'],
  });
  assert.throws(() => assertBootstrapTarget({ data: { ...config, publishableKey: '' } }, target), /application key/);
  assert.throws(() => assertBootstrapTarget({ data: { ...config, apiUrl: 'https://api.1ecomm.com' } }, target), /staging API/);
  assert.throws(() => assertBootstrapTarget({ data: { ...config, storeId: 'other' } }, target), /requested store/);
  assert.throws(() => assertBootstrapTarget({ data: { ...config, apiVersion: 'v2' } }, target), /staging API/);
  assert.throws(() => assertBootstrapTarget({ data: { ...config, capabilities: [] } }, target), /catalog capability/);
  assert.throws(() => assertBootstrapTarget(null, target), /bootstrap configuration/);
});
