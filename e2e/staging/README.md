# Staging Vue guest order status case

This suite uses a real generated Vue storefront and the staging Service. It has its own Playwright configuration. The default CLI browser matrix excludes this case. Push CI verifies that the dedicated config discovers it without starting a browser.

## Provision an isolated staging fixture

Use an orders-enabled managed application on the fixture's staging site. Confirm that public bootstrap resolves that exact application (bootstrap chooses the oldest active application on the site). Its browser key must have `orders:read` and allow the chosen local preview origin. When using a lease, the application must be attached to that active lease and the order must belong to it. Provisioning and release are performed by the fixture owner outside this read-only case.

Read the expected order status from persisted staging state independently of the guest lookup response. Record the Service build commit from staging `/version`. Keep the fixture file outside the repository and restrict access because it contains an order number and email. Example shape with dummy values:

```json
{
  "storefrontOrigin": "http://127.0.0.1:4174",
  "apiCommit": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  "storeId": "00000000-0000-0000-0000-000000000001",
  "applicationId": "00000000-0000-4000-8000-000000000002",
  "orderNumber": "E2E-EXAMPLE",
  "checkoutEmail": "guest@example.invalid",
  "expectedStatus": "delivered"
}
```

Build the CLI and scaffold Vue against the explicit staging bootstrap. Replace the store UUID with the isolated fixture site from the file.

```sh
npm run build
node dist/cli.js init /path/to/vue-fixture --store-id <fixture-site-uuid> \
  --bootstrap-url https://api.qa.1ecomm.com --framework vue -y --install --no-start
```

In the generated storefront, run `npm run build` and `npm run preview -- --host 127.0.0.1 --port 4174 --strictPort`, using the fixture file's exact allowed host and port. From the CLI checkout run:

```sh
E2E_STAGING_ORDER_FIXTURE=/path/to/fixture.json npm run test:e2e:vue-order:staging
```

The case checks the staging commit, bootstrap site and managed application, request origin and key, API response, and rendered status. It then submits the fixture order with an incorrect email and checks the 404 and cleared result. Playwright does not save screenshots, videos, or traces. The fixture owner stops the preview, releases the isolated fixture, and records independent cleanup evidence.

## Full browser matrix

Main and release-tag pushes run the CLI build, unit tests and staging case discovery. The full legacy matrix runs on the nightly schedule when the staging fixture variables are configured, or on manual dispatch with the same configuration. Set `E2E_BOOTSTRAP_URL=https://api.qa.1ecomm.com` and `E2E_STORE_ID` to the isolated staging fixture's UUID. The matrix bootstrap rejects other API origins, redirected responses and responses for a different store.
