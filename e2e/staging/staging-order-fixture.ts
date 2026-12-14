import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

export const stagingApiOrigin = 'https://api.qa.1ecomm.com';

export interface StagingOrderFixture {
  storefrontOrigin: string;
  apiCommit: string;
  storeId: string;
  applicationId: string;
  orderNumber: string;
  checkoutEmail: string;
  expectedStatus: string;
}

const fields = [
  'storefrontOrigin',
  'apiCommit',
  'storeId',
  'applicationId',
  'orderNumber',
  'checkoutEmail',
  'expectedStatus',
] as const;

export function keyFingerprint(key: string): string {
  return createHash('sha256').update(key).digest('hex');
}

export function parseStagingOrderFixture(input: unknown): StagingOrderFixture {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    throw new Error('The staging order fixture must be a JSON object.');
  }
  const data = input as Record<string, unknown>;
  for (const name of fields) {
    const value = data[name];
    if (typeof value !== 'string' || !value.trim() || value !== value.trim()) {
      throw new Error(`The staging order fixture requires a nonempty ${name}.`);
    }
  }
  const fixture = Object.fromEntries(fields.map((name) => [name, data[name]])) as unknown as StagingOrderFixture;
  let storefront: URL;
  try {
    storefront = new URL(fixture.storefrontOrigin);
  } catch {
    throw new Error('The staging storefront must be an explicit HTTP loopback origin.');
  }
  if (storefront.protocol !== 'http:' || !['localhost', '127.0.0.1'].includes(storefront.hostname)
      || !storefront.port || storefront.origin !== fixture.storefrontOrigin) {
    throw new Error('The staging storefront must be an explicit HTTP loopback origin.');
  }
  if (!/^[0-9a-f]{40}$/.test(fixture.apiCommit)) {
    throw new Error('The staging order fixture requires the exact Service build commit.');
  }
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(fixture.applicationId)) {
    throw new Error('The staging order fixture requires the exact managed application UUID.');
  }
  if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(fixture.storeId)) {
    throw new Error('The staging order fixture requires a site UUID.');
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fixture.checkoutEmail)) {
    throw new Error('The staging order fixture requires a valid checkout email.');
  }
  return fixture;
}

export function loadStagingOrderFixture(path = process.env['E2E_STAGING_ORDER_FIXTURE']): StagingOrderFixture {
  if (!path) {
    throw new Error('Set E2E_STAGING_ORDER_FIXTURE to an isolated staging order fixture file.');
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    throw new Error('Could not read the staging order fixture as JSON.');
  }
  return parseStagingOrderFixture(parsed);
}
