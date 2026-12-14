export const stagingApiOrigin = 'https://api.qa.1ecomm.com';

export interface E2eTarget {
  bootstrapUrl: string;
  storeId: string;
}

export function stagingTarget(env: NodeJS.ProcessEnv): E2eTarget {
  if (env['E2E_BOOTSTRAP_URL'] !== stagingApiOrigin) {
    throw new Error(`Set E2E_BOOTSTRAP_URL to ${stagingApiOrigin} for the CLI browser matrix.`);
  }
  const storeId = env['E2E_STORE_ID'];
  if (!storeId || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(storeId)) {
    throw new Error('Set E2E_STORE_ID to the exact isolated staging fixture store UUID.');
  }
  return { bootstrapUrl: stagingApiOrigin, storeId };
}

interface BootstrapConfig {
  apiUrl: string;
  apiVersion: string;
  publishableKey: string;
  capabilities: string[];
}

export function assertBootstrapTarget(body: unknown, target: E2eTarget): BootstrapConfig {
  if (typeof body !== 'object' || body === null || !('data' in body)
      || typeof body.data !== 'object' || body.data === null) {
    throw new Error('The staging bootstrap configuration is missing.');
  }
  const data = body.data as Record<string, unknown>;
  if (data['storeId'] !== target.storeId) {
    throw new Error('The staging bootstrap did not return the requested store.');
  }
  if (data['apiUrl'] !== target.bootstrapUrl || data['apiVersion'] !== 'v1') {
    throw new Error('The bootstrap did not return the exact v1 staging API.');
  }
  const capabilities = data['capabilities'];
  if (!Array.isArray(capabilities) || !capabilities.every((value) => typeof value === 'string')
      || !capabilities.includes('catalog')) {
    throw new Error('The staging fixture needs the catalog capability.');
  }
  const publishableKey = data['publishableKey'];
  if (typeof publishableKey !== 'string' || !publishableKey) {
    throw new Error('The staging bootstrap did not return an application key.');
  }
  return { apiUrl: target.bootstrapUrl, apiVersion: 'v1', publishableKey, capabilities };
}

export async function readStagingBootstrap(target: E2eTarget): Promise<BootstrapConfig> {
  const response = await fetch(`${target.bootstrapUrl}/v1/headless/stores/${target.storeId}/config`, {
    signal: AbortSignal.timeout(15_000),
    redirect: 'error',
  });
  if (!response.ok) {
    throw new Error(`The staging fixture bootstrap returned HTTP ${response.status}.`);
  }
  return assertBootstrapTarget(await response.json(), target);
}
