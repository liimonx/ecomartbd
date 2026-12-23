# Ecomart admin dashboard

**Status** — Phases 1 through 5 implemented and verified locally. Staging and production rollout remain pending. See the [setup and verification guide](README.md). The storefront and Laravel API remain separate applications.

**First milestone** — A fulfillment operator signs in, finds an unfulfilled order, opens its private shipping details, packs it and records a tracking number. The shopper sees the new status and tracking number in [My Orders](../store-web/src/components/account/Orders.tsx). A finance operator can inspect the receipt but cannot read its shipping address or change fulfillment.

## Dashboard design

Use a responsive staff workspace with a collapsible sidebar, page heading, staff identity and sign-out. Start each role on a scoped overview. Give admins a cross-store overview and recent activity. Each count opens the filtered list behind it. Keep the first release focused on work staff can act on.

| Page | Primary task | Access |
| --- | --- | --- |
| `/login` | Sign in, recover an expired session and return to an allowed internal page | Signed-out visitors |
| `/` | See relevant counts, exceptions, recent work and last refresh time | Staff, scoped by permissions |
| `/orders`, `/orders/[id]` | Filter orders, review snapshots and totals, manage shipment or cancellation | Fulfillment and finance share read access. Only fulfillment sees shipping details and fulfillment actions. |
| `/products`, `/products/[id]` | Search published and hidden products, edit descriptions, visibility and pack pricing | Catalog |
| `/inventory` | Find a SKU, review availability, enter a signed adjustment and reason | Inventory |
| `/payments`, `/payments/[id]` | Review pending bKash payments, reconcile uncertain outcomes, issue eligible full refunds | Finance |
| `/audit` | Inspect actor, time, subject, reason and before/after changes | Admin |

The [Laravel policy](../store-api/app/Policies/StorePolicy.php) grants admin all of these permissions. Each user currently has one role. Customers have no dashboard access. Keep role grants and revocation in the existing trusted `php artisan store:role` workflow.

On desktop, put filters above compact tables and open the full record on a dedicated, linkable page. On mobile, show the identifying fields, status and primary action first. Preserve filters and pagination in the URL. Use text alongside status colors, visible keyboard focus, labeled controls and accessible confirmation dialogs. Show loading, empty, forbidden, missing and retry states separately.

## Technical decisions

- Match [store-web](../store-web/package.json) with Next.js App Router, strict TypeScript, Atomix, Phosphor icons, Sass, Axios, Zod and Playwright. Use the same Node version and npm workflow. Start the admin on `http://localhost:3001`, the storefront on port 3000 and Laravel on port 8000.
- Organize routes under `src/app/(auth)` and `src/app/(dashboard)`. Put the shell in `src/components`, feature code under `src/features/{orders,catalog,inventory,payments,audit}` and transport, schemas and money helpers under `src/lib`. Use Zustand only for shared session or interface state. Keep server records scoped to the active session.
- Follow the [storefront client](../store-web/src/lib/api.ts), [resource schemas](../store-web/src/lib/types.ts) and [money formatter](../store-web/src/components/storefront/PriceBreakdown.tsx). Start with independent builds and contract tests. Avoid importing sibling application internals or migrating the repository to a workspace as a prerequisite.
- Laravel owns authorization, data validation, transitions, totals, inventory and payment verification. Use authenticated browser requests for private reads and writes. Never place private data in static output, shared caches, analytics, browser storage or URL filters. Keep provider credentials on the server.
- Use BDT (৳) for current prices and integer poisha for price writes. Parse decimal input exactly. Honor the recorded currency and prices for historical orders. Display times in Asia/Dhaka and exchange timestamps in UTC. Keep the current demo rates and simulated payment setup.

## API contract

All endpoints below are relative to `/api`. The [route file](../store-api/routes/api.php), [staff controller](../store-api/app/Http/Controllers/StaffController.php) and [operations guide](../store-api/OPERATIONS.md) are the implementation references. Proposed routes require Laravel work.

| Area | Available today | Proposed addition |
| --- | --- | --- |
| Access | `GET /user`, `POST /login`, `POST /logout`. [UserResource](../store-api/app/Http/Resources/UserResource.php) returns only ID, name and email. Staff use `POST /staff/login` and `GET /staff/me` with verified identity, role, read abilities and separately enabled writes. | — |
| Orders | `GET /staff/orders` supports ID, order status, payment method, payment status, fulfillment and page filters, 20 per page. `GET /staff/orders/{id}` returns the receipt. Separate `GET /staff/orders/{id}/shipping` and `PATCH /staff/orders/{id}/fulfillment` require fulfillment permission. | — |
| Products | Catalog-only `GET /staff/products` and `GET /staff/products/{id}` include hidden records and ordered packs. `PATCH /staff/products/{id}` and `PATCH /staff/variants/{id}/price` require the corresponding `expected_version`. | — |
| Inventory | Inventory-only `GET /staff/variants` lists packs with SKUs, product visibility and stock. `POST /staff/variants/{id}/adjustments` checks expected stock. | — |
| Finance | `GET /staff/payments` lists exceptions and supports order ID, method, state and pagination filters. `GET /staff/payments/{id}` reports the permitted action without provider identifiers. Use `POST /staff/orders/{id}/refund` or `POST /staff/orders/{id}/reconcile` as appropriate. | — |
| Audit | `GET /staff/audit` returns 30 entries per page with actor, target, action and Dhaka date filters. The client validates the top-level paginator. | — |
| Overview | `GET /staff/overview` returns permitted counts, a UTC timestamp and admin-only recent activity. | — |

Do not substitute customer `GET /orders/{id}` for staff detail. It intentionally scopes access to the shopper. Validate private responses with Zod and return `Cache-Control: private, no-store`. Distinguish list pagination from the audit paginator.

## Implementation phases

### 1. Project foundation and staff sessions

- [x] Scaffold the independent app, environment example, lockfile, layout, responsive navigation and accessible sign-in form. Add typecheck, lint, build, browser and integration scripts.
- [x] Add an explicit `ADMIN_URL` to Laravel's exact credentialed CORS origins and add `localhost:3001` to Sanctum's stateful domains. Keep [bKash returns](../store-api/app/Http/Controllers/BkashController.php) tied to the storefront URL explicitly instead of relying on CORS array order.
- [x] Implement staff sign-in with rate limiting, staff eligibility checks before login and session rotation. The [customer login](../store-api/app/Http/Controllers/SessionController.php) merges guest carts. Staff sign-in must leave shopper carts untouched. Use Sanctum cookies and the origin-root `/sanctum/csrf-cookie` handshake for writes.
- [x] Resolve the session boundary explicitly. The two localhost ports share cookies for the same API. For the local MVP use separate browser profiles for simultaneous staff and shopper testing. Refuse silent account replacement, explain shared logout and recheck identity on focus, session changes and permission failures. Decide on isolated staff cookies and API host before deploying if simultaneous sessions in one profile are needed.
- [x] Load `/staff/me` before private reads. Build menus from abilities, guard direct URLs and enforce every operation in Laravel. Abort old requests and clear private state on sign-out or role loss. No self-registration.

**Pass** — All five staff roles land on permitted pages. A guest gets 401 and a customer gets 403 on private staff reads. A revoked account loses access after refresh. Login, logout, CSRF and account switching work against real Laravel without merging a guest cart.

### 2. Order queue and fulfillment

- [x] Deliver the read-only queue and direct detail route first. Include ID search, payment and fulfillment filters, pagination, item snapshots, totals, currency and tracking. Keep order, payment and fulfillment status separate.
- [x] Fetch shipping contact only when an authorized operator opens it. Never include it in general list responses or finance views.
- [x] Follow [FulfillOrder](../store-api/app/Services/FulfillOrder.php). Confirmed orders progress from unfulfilled to packed, shipped with tracking, then delivered. Allow cancellation only before shipment and outside in-flight payment creation or execution. Explain the inventory and refund effects before confirmation.
- [x] Require a reason and reload after conflicting or uncertain results. The server restores stock on cancellation. Never perform a second adjustment from the dashboard.

**Pass** — Complete the first milestone in two browser profiles. Verify finance cannot fetch shipping data, shipped orders cannot be cancelled and repeated cancellation restores stock exactly once.

### 3. Catalog and inventory

- [x] Build staff product and pack reads before editors. Support search by name, slug and SKU, visibility filters, out-of-stock filtering and paginated results.
- [x] Edit existing product name, description and publication status. Validate selling and regular prices, sending explicit null to remove a sale. Add a version check to catalog writes so concurrent edits return 409 instead of overwriting another operator's work.
- [x] Preview stock before and after a signed nonzero adjustment. Submit `delta`, `expected_stock` and `reason`. On 409 reload the count and require another review. Preserve entered values on validation failure.

**Pass** — A hidden product can be found and republished. A pack price change appears in the storefront after refresh. Two competing stock edits cannot both apply to the same expected count. Catalog and inventory roles cannot perform each other's writes.

### 4. Payment exceptions and refunds

- [x] Build a finance queue for pending, creating, executing, refund-due and refunding orders. Show payment method, order ID, amount and last known server state. Distinguish test orders from bKash.
- [x] Reconcile an existing provider transaction with an empty JSON body. After a timeout, refresh the order and offer reconciliation where eligible. Never automatically replay a payment or refund.
- [x] Confirm the order ID, currency, full amount and reason before a refund. Allow it only for a cancelled bKash order in `refund_due`. Use the existing [payment service](../store-api/app/Services/BkashPayments.php). Refunds do not add stock.
- [x] Reuse the [local provider simulation](../store-api/tests/Browser/bkash.php) in isolated tests. Keep real payment starts and production checkout disabled.

**Pass** — A simulated paid order cancels, restocks once and receives one full refund. Reconciliation resolves an interrupted refund. A fulfillment operator cannot issue a refund.

### 5. Overview, audit and release checks

- [x] Replace the initial role landing pages with permission-scoped overview cards. Start with hidden products, out-of-stock packs, confirmed orders awaiting packing, packed orders awaiting shipment, unresolved payments and refunds due. Omit unavailable counters. Never infer totals from a single page of records.
- [x] Add the admin-only audit explorer using [StaffAction](../store-api/app/Models/StaffAction.php). Show actor ID, target, timestamp, reason and readable differences. Label poisha amounts as BDT. Confirm which operations produce audit events and cover any gaps before claiming full history.
- [x] Run Laravel policy and transaction tests, isolated Playwright tests, accessibility checks and full application tests using a disposable PostgreSQL database. Serialize jobs sharing `ecomart_test` and use separate test ports. Verify desktop and mobile behavior, keyboard access, stale responses and redaction.
- [x] Add a [dashboard CI job](../.github/workflows/admin.yml) and [setup and release guide](README.md). Verify trusted origins, HTTPS cookies, staff revocation, warning logs and read-only rollback locally.
- [ ] Before deployment, verify the real proxy, certificate, trusted hosts, monitoring delivery and rollback in staging. Release read-only screens first, then enable writes by permission.

**Pass** — Each counter agrees with its filtered list. Unauthorized counts and actions are absent from both responses and UI. A reviewer can trace a stock adjustment, cancellation and refund to the responsible operators.

## Shared behavior and scope

All staff changes that require a reason accept 1–255 characters. Keep customer information out of reasons. Disable duplicate submissions. On 401 clear private state and return to sign-in. On 403 recheck permissions. On 404 show an unavailable record. On 409 refresh and require review. On 419 refresh the session before an explicit retry. Show 422 errors by field and 429 guidance without automatic writes.

**Deferred** — Product creation, media uploads, collection management, customer and contact inboxes, staff role editing, bulk imports, revenue charts, automated stock-hold expiry and partial refunds require additional API or business decisions. Keep the first dashboard focused on the existing operational workflows.
