# Ecomart staff workspace

Staff can sign in, manage orders, edit products, adjust pack stock and review payments. See the [implementation plan](PLAN.md) and [release checks](#release-checks).

## Overview and audit

Staff start on [Overview](http://localhost:3001/). Select a count to open its filtered list. Catalog sees hidden products, inventory sees zero-stock packs, and fulfillment sees confirmed orders awaiting packing or shipment. Finance sees unresolved payments (pending, creating, executing or refunding) and a separate count for refunds due. Counts come from Laravel, cover every page and reflect the last refresh. Admins see all six counts and recent activity.

[Audit log](http://localhost:3001/audit) is admin-only. Filter by actor ID, target type and ID, action or inclusive Dhaka calendar dates. Expand an event with Enter or Space to compare values. Use **View target history** to follow the same product, variant or order across events. Amounts display in BDT. Order cancellations appear under fulfillment updates. Provider identifiers, customer contact fields and tracking numbers are excluded from the comparison. Keep sensitive data out of free-text reasons.

The log covers recorded staff mutations. Product edits, pricing, inventory adjustments, fulfillment and refund submissions have audit entries. From Phase 5 onward, successful staff payment reconciliation and refund confirmation also record the operator who confirmed the outcome. Earlier outcomes are not backfilled. Customer callbacks, role changes through the console, reads, failed operations and no-change status checks are outside this history.

## Work with orders

Open [Orders](http://localhost:3001/orders). Apply an exact order ID or combine order, payment, method and fulfillment filters. Timestamps use Dhaka time. Each receipt displays the original product and pack details, recorded currency and totals. The back link keeps the queue filters and page.

- Fulfillment staff and admins can reveal the shipping contact on demand. Finance has read-only order access without shipping contact.
- For confirmed orders, mark packed, enter tracking when shipping and mark delivered after delivery. Give an audit reason for every change.
- Before shipment, cancellation restores stock automatically. Paid orders need a separate finance refund. Resolve any payment in progress first.
- After a conflict or an interrupted save, review the refreshed receipt before acting again. Use Refresh if another operator has updated the order.

## Manage products and inventory

[Products](http://localhost:3001/products) includes hidden products. Search by name, slug or SKU and filter by visibility or pack availability. Open a product to edit its details, republish it or change an individual pack price. Enter taka with up to two decimal places. The regular price must exceed the selling price. Clear it to remove the sale.

[Inventory](http://localhost:3001/inventory) shows one row per SKU. Enter a signed change such as `+5` or `-2`, check the resulting stock, and enter an audit reason. After a conflict, review the refreshed values before editing again. A pack may disappear from a filtered view when its stock changes.

The catalog and inventory roles have separate permissions. Admins have both. Run `php artisan migrate` in `store-api` before using these screens. The new migration adds independent product and pack version counters.

## Review payments

Finance staff and admins can open [Payments](http://localhost:3001/payments) or follow **Review payment** from an order. The queue starts on **Needs review** and includes pending payments, checkout creation, executing payments, refunds due and refunds in progress. Select **All statuses** to find settled or test orders. Filters and pagination stay in the URL.

- Open an order number to see its recorded amount, currency, method and latest server state. A pending order can exist before a bKash checkout has started.
- **Reconcile payment** and **Reconcile refund** request a status check for an existing transaction. Refresh while checkout creation is still in progress.
- Only a cancelled bKash order with a verified transaction and a refund due can offer **Review refund**. Enter an audit reason, review the order number and full amount, then confirm. Cancellation already restored stock.
- If a response is lost, check the refreshed state. For a refund in progress, reconcile it before taking any further action. The app never automatically repeats a submission.

The normal local environment keeps the gateway disabled. The integration suite exercises the bKash path with a local simulator and fixture credentials. No real payment details are needed. See the [API operations guide](../store-api/OPERATIONS.md).

## Run locally

Start [store-api](../store-api/README.md) on port 8000 with its database running and migrations applied. Use these values in `store-api/.env` and restart Laravel after changing them. Run `php artisan config:clear` if configuration was cached.

```dotenv
FRONTEND_URL=http://localhost:3000
ADMIN_URL=http://localhost:3001
SANCTUM_STATEFUL_DOMAINS=localhost:3000,localhost:3001,localhost:8000
```

From this directory, use Node 24.2.0 and npm.

```sh
nvm use
npm ci
npm run dev
```

Open [the dashboard](http://localhost:3001). Defaults match [.env.example](.env.example). Override public URLs in `.env.local` before starting or building. Keep the same hostname across applications. The storefront is optional for signing in with an existing account.

### Staff access

Use a dedicated account. If necessary, register that account through the storefront and sign out. A trusted operator can assign an existing account a role from `store-api`, replacing the example email with the intended address.

```sh
php artisan store:role staff@example.test fulfillment
```

| Role | Sections beyond Overview |
| --- | --- |
| admin | All sections including Audit log |
| catalog | Products |
| inventory | Inventory |
| fulfillment | Orders and shipping |
| finance | Payments and read-only orders without shipping contact |

Use `customer` to revoke staff access. Laravel checks gates on each staff request. The browser rechecks on focus, reload, admin tab session changes and authorization errors. Use the session's AbortSignal for private reads so changing accounts or permissions cancels old work.

**Local cookies are shared across ports.** Use separate browser profiles for simultaneous shopper and staff sessions. Staff login refuses to replace a signed-in account and skips guest cart merging. Signing out invalidates the shared session, including any guest cart association. Use a separate profile before signing in if you need to keep a shopper cart accessible.

## Verification

Install OpenSSL for the temporary HTTPS certificate and Chromium with `npx playwright install chromium`. Run these commands sequentially.

- `npm run check` runs type generation, TypeScript, ESLint, a production build and mocked browser tests on port 3195. The tests include axe checks of sign-in, overview, order queue, mobile detail, product editing, inventory, payment filtering the mobile refund confirmation and keyboard-accessible audit details.
- `npm run test:integration` builds for port 3194, starts Laravel on 18003 and runs a temporary storefront on 3193 using the installed dependencies in `store-web`. Two browser profiles verify shopper tracking, fulfillment, cancellation and access changes against PostgreSQL. It migrates and seeds `ecomart_test` and creates disposable accounts and orders there. Each run ships one seeded pack, cancels a second order and creates a test product to verify storefront pricing and competing stock edits. A separate simulator run verifies an interrupted refund, reconciliation and a single stock restoration. Run separately from other suites using that database.
- From `store-api`, run `composer test` and `bash tests/Browser/run.sh` for Laravel and storefront session regressions.

Test builds embed test API URLs. Run `npm run build -- --webpack` again with the intended environment before `npm start`. The HTTPS test runs a short-lived Laravel server on 18004 behind an isolated TLS proxy on 18443, with a test origin on 3192. Only its disposable browser context accepts the self-signed certificate. No certificate is installed system-wide.

## Release checks

The [CI job](../.github/workflows/admin.yml) runs the Laravel, dashboard and integration suites sequentially against its own PostgreSQL service. Complete these deployment checks in staging before releasing.

1. Build with the intended public API and storefront URLs. Apply Laravel migrations and set exact HTTPS `FRONTEND_URL` and `ADMIN_URL` origins, `SANCTUM_STATEFUL_DOMAINS` hosts including nonstandard ports, `SESSION_SECURE_COOKIE=true`, `APP_DEBUG=false` and `STAFF_WRITE_PERMISSIONS=none`. Keep live checkout disabled. Review cookie isolation if shoppers and staff must share a browser profile.
2. Verify the deployed certificate and proxy, allowed and rejected CORS origins, the Secure and HttpOnly session cookie, readable Secure XSRF cookie, login, logout and role revocation on focus. Confirm read-only pages work and write requests return 403. The local proxy tests do not validate a deployed certificate.
3. Enable only approved capabilities in the Laravel environment, for example `STAFF_WRITE_PERMISSIONS=catalog,inventory`. The allowlist accepts `catalog`, `inventory`, `fulfillment` and `finance`. Local and testing default to all four. Other environments default to none. Laravel also checks each user's role. Rebuild cached configuration and restart long-running workers after each change. Reload the dashboard and verify each newly enabled action with staging data.
4. Route Laravel's `staff.request_failed` warnings to the deployment's monitoring service. The events include the route template, method and HTTP status for 403, 409, 419, 429 and 5xx responses. Exercise an intentional denial and confirm receipt. Investigate sustained access, CSRF or conflict errors and alert on repeated server failures. Check pending payments and refunding orders before retrying any operation.
5. To roll back, set `STAFF_WRITE_PERMISSIONS=none`, reload configuration and verify that reads still work and writes return 403. Restore the prior compatible app builds if needed. Preserve orders, audit history and stock movements. Reconcile outstanding provider operations before re-enabling writes.
