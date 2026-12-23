# Ecomart Laravel backend plan

**Status** — Backend phases 1 through 4 are implemented. Phase 5 has [staff APIs and a bKash sandbox integration](OPERATIONS.md) under local test. Storefront integration remains open. See the [API setup guide](README.md) for installed versions and checks. The first milestone is a seeded, browsable catalog and a working browser session. The first complete purchase is a test order with no money collected.

## Design and boundaries

Use one Laravel application and one relational database. Target Laravel 13 with Sanctum, following the [storefront contract](../store-web/docs/laravel-api.md). PHP 8.4.5 and Composer 2.8.6 are installed locally. PostgreSQL is recommended for development, CI and production so checkout tests exercise the same locking behavior. Confirm hosting support and record actual versions at setup.

Next.js owns rendering, navigation and form state. Laravel owns identity, catalog visibility, prices, stock, carts, orders and permissions. Group routes by resource in `routes/api.php`. Use Form Requests for input, policies for access, API Resources for JSON, and dedicated actions for cart merging and order placement. Keep controllers small. Defer additional services until there is a concrete workload.

Use the [TypeScript types](../store-web/src/lib/types.ts), [Axios client](../store-web/src/lib/api.ts) and [test examples](../store-web/tests/fixtures.ts) as compatibility checks. Keep the existing `/api` base. Successful resources use `data`, lists add `meta`, IDs are positive integers and timestamps are UTC ISO 8601. Store money in integer minor units with one configured currency and serialize decimal strings. Preserve the optional camelCase `regularPrice` field.

## Decisions before implementation

| Decide by | Recommended starting point | Impact |
| --- | --- | --- |
| Catalog import | Keep fixture USD in development. Confirm launch currency and precision before entering real prices. | If launching in BDT, supply BDT prices and update formatting and price bands together. |
| Catalog integration | Every food pack is a distinct variant. Use the first ordered pack for listing price. | Matches current filters. Reject null variant IDs for packs. Support a hidden default SKU for simple products if needed. |
| Session integration | Allow guest carts. Merge on login or registration by summing matching quantities, flag excess stock for review and block checkout until resolved. | Transfer once during session rotation. Refresh Zustand after identity changes and clear it on logout. |
| Checkout integration | Require sign-in for the initial purchase flow. | Add a return to checkout after login. If guest purchases are required, design private receipt access and recovery before enabling them. |
| Live sales | Confirm shipping regions, address and phone fields, delivery rates, tax, discounts, payment method, cancellation, returns and refund rules. | The current form sends only name, email and address. Do not accept live orders until totals and fulfillment terms are visible and agreed. |
| Staff rollout | Define catalog, inventory and fulfillment permissions and choose an admin UI. | Keep authorization in Laravel regardless of the UI. |

## Delivery sequence

### 1. Foundation and sessions

- [x] Scaffold Laravel in an empty temporary directory and move the generated project into `store-api/`, preserving this plan. Add a setup README, environment example, lockfile, migrations, dedicated test database and backend CI.
- [x] Configure the browser at `localhost:3000` and API at `localhost:8000/api`. Include frontend ports in Sanctum stateful domains. Configure credentialed CORS for trusted origins, preflight and the XSRF and idempotency headers. Serve `GET /sanctum/csrf-cookie` outside the API prefix.
- [x] Implement `POST /register` (201), `POST /login` (200), `GET /user` (200) and `POST /logout` (204). Return a User with numeric ID on authentication. Rotate sessions on sign-in, invalidate on logout and throttle authentication attempts. Keep private reads out of shared caches.

**Pass when** a real browser can register, reload, read its user and log out. Invalid credentials and expired CSRF produce JSON errors. A logged-out session cannot read the previous account.

### 2. Catalog and discovery

- [x] Migrate products, ordered images, variants with unique SKUs and nonnegative stock, collections, ordered collection membership and related-product links. Enforce unique product and collection slugs. Index published listings and foreign keys.
- [x] Seed from the [food catalog](../store-web/tests/catalog.ts). Preserve IDs, slugs, image paths, pack order, sale prices, unavailable packs and recommendation order. Include the seven food categories plus all, featured, best-sellers, new and sale. Sale includes a product when any pack is discounted.
- [x] Implement `GET /products`, `GET /products/{slug}` and `GET /collections/{slug}`. Return collection products in `data.products` with top-level pagination metadata. Include `GET /collections` for navigation and `GET /products/{slug}/related` for recommendations.
- [x] Support `q`, `sort`, `page`, bounded `per_page` and repeated `price_ranges[]`. Match any selected band, including the lower bound and excluding the upper. Apply filters before pagination. Support default, price-asc, price-desc and name-asc with ID tie-breakers.
- [ ] Replace runtime fixtures in Next.js with public server reads. Move filter state into URLs, distinguish 404 from API downtime and start with uncached reads. Keep fixtures for tests.

**Pass when** Medjool Dates shows the discounted 500 g pack and unavailable 1000 g pack, appears in Sale, and a shared filtered collection URL restores the same results.

### 3. Session carts

- [x] Create carts and cart items. Associate guests through the server session and users through account ownership. Enforce one active cart per owner and one line per purchasable SKU. Record the last quoted unit price for change detection. Adding items does not reserve stock.
- [x] Implement `GET /cart`, `POST /cart/items`, `PATCH /cart/items/{itemId}` and `DELETE /cart/items/{itemId}`. Validate product and variant membership, positive integer quantities and combined stock. Scope every item lookup to the active cart.
- [x] Return 200 with the full cart after every edit, including deletion. Each item price is a unit price. Compute total from current prices and quantities. Merge carts transactionally.
- [ ] In the storefront, reconcile the [cart store](../store-web/src/store/cartStore.ts) on session changes.

**Pass when** edits survive reload, failed edits preserve confirmed state, the last removal returns an empty array and zero total, and switching accounts never exposes another cart.

### 4. Checkout and customer orders

- [x] Create orders, immutable order items, inventory movements and checkout request records. Snapshot contact details, address, currency, totals, product and pack descriptions, images, quantities and unit prices. Keep historical responses compatible with the current Order type after catalog edits.
- [x] Implement `POST /orders` with the [existing form](../store-web/src/components/storefront/CheckoutForm.tsx) and required UUID `Idempotency-Key`.
- [ ] Persist the attempt key across reloads in the client and reset it for a new purchase. Agree on retention before launch.
- [x] Add paginated `GET /orders` and owner-only `GET /orders/{id}`.
- [ ] Populate both storefront order pages. Show order confirmation only after receiving a valid ID.

**Order placement transaction**

1. Validate the form and identify the customer. Claim a unique customer/key pair atomically. Resolve retries before reading the now-empty cart. Return the original order (200) for identical input and reject changed input under a completed key (409).
2. Lock the active cart and its lines, then lock SKU rows in stable ID order. All cart mutations must respect the same cart lock. Reject empty carts and recheck publication, prices and stock. On changes, roll back and return a conflict for review.
3. Calculate totals on the server. Insert the order and snapshots, decrement stock, record inventory movements, clear the cart and associate the key with the order in one commit. Return 201. Failures leave cart, stock and key available for retry.
4. Dispatch any notifications after commit. Keep external payment calls outside database locks.

**Pass when** two buyers racing for one pack produce one sale, concurrent retries produce one order and stock adjustment, and a lost response can be replayed. Another account receives 404 for a private order URL.

### 5. Operations and launch

- [x] Add staff policies, audited catalog edits, inventory adjustments and permitted fulfillment transitions. Expose only authorized actions. Test customer denial and staff role boundaries.
- [x] Add a checkout quote with shipping, tax, discounts and payable total. Require review when a quote changes. Define separate order, payment and fulfillment states and when to reserve, release or restore stock.
- [x] Implement bKash sandbox hosted checkout, server-side verification, duplicate callback handling, manual reconciliation and full pre-shipment refunds. Test with simulated responses.
- [ ] Validate with merchant sandbox credentials and BDT prices. Integrate storefront quote acceptance, payment redirects and pending outcomes. Confirm launch rates, stock expiry, return rules and production API access.
- [ ] Verify staging HTTPS cookies, preflight, backups and restore, error monitoring and deployment rollback. Reconcile staging purchases, cancellations and refunds against inventory and order history. Local PostgreSQL restore and migration rollback passed on a disposable copy.

## Verification for every milestone

Run `php artisan route:list` and `php artisan test` in the initialized API using a dedicated test database. Include resource shape, validation, authorization and rollback tests. Use separate database connections for race cases. Cover 401, 403, 404, 409, 419, 422 and 429 with JSON responses and useful client recovery.

Run `npm run check` in `store-web/` for its mocked browser suite. Separately build with the live API URL using `npm run build`, start the app and exercise the seeded Laravel instance without interception. Record live results independently. Update the contract, examples, types and tests in the same change whenever payloads evolve.
