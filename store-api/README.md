# Ecomart API

Laravel 13.49.0 and Sanctum 4.5.0 serve the [Next.js storefront](../store-web/README.md). The API supports cookie authentication, public catalog reads, session carts customer orders and [staff operations and bKash sandbox checkout](OPERATIONS.md). See the [plan](PLAN.md) and [client contract](../store-web/docs/laravel-api.md) for later endpoints.

## Local setup

Use PHP 8.4 with PDO PostgreSQL, mbstring and Argon2id support, Composer 2 and PostgreSQL. Local verification used PHP 8.4.5 and PostgreSQL 19.0. CI targets PostgreSQL 17. Run these commands from `store-api/` with a local database role that can create databases.

```sh
composer install
cp -n .env.example .env
createdb ecomart
createdb ecomart_test
```

Set `DB_USERNAME`, `DB_PASSWORD`, host and port in the ignored `.env` to match that role. Generate an application key on first setup only, if `APP_KEY` is blank.

```sh
php artisan key:generate
php artisan migrate
php artisan serve
```

Check [health](http://localhost:8000/up). Start the storefront on `http://localhost:3000` with `NEXT_PUBLIC_API_URL=http://localhost:8000/api`. Use localhost consistently for browser requests. The API has no homepage or frontend asset build.

### Optional project-local PostgreSQL

If you have no running server, use `bin/local-db init` from `store-api` instead of the two `createdb` commands. This Unix helper uses PostgreSQL executables on PATH or in the ignored `.local/postgres/bin`. It initializes a dedicated cluster under `.local/data`, starts it on a private Unix socket and creates the two databases only if missing. Copy the printed database settings to the ignored `.env` and run the usual migrations and seed. Database access relies on the private directory permissions. No TCP listener is opened.

Use `bin/local-db status`, `bin/local-db stop` and `bin/local-db start` between sessions. Start Laravel with `php artisan serve --host=localhost --port=8000`. The [storefront verification](../store-web/README.md) runs against `ecomart_test`. Keep it separate from development data and run it after the Laravel suite.

## Catalog

After migrating a fresh development database, run `php artisan db:seed --class=CatalogSeeder`. This imports the [fixture snapshot](database/seeders/catalog.json) with nine products, 19 packs and 12 collections. Seeding skips a database containing products or collections to preserve existing stock. Image paths resolve against the storefront's public directory.

All catalog routes accept anonymous GET requests. Products with no pack at position zero and unpublished records are hidden. Missing or hidden slugs return 404.

| Path | Response |
| --- | --- |
| `/api/products` | Paginated products |
| `/api/products/{slug}` | One product with ordered image paths and variants |
| `/api/products/{slug}/related` | Paginated recommendations in curated order |
| `/api/catalog/settings` | Public `currency` and `price_bands` with `key`, inclusive decimal `min` and nullable exclusive `max` |
| `/api/collections` | Paginated navigation summaries with id, name, slug, `is_category` and nullable `thumbnail` |
| `/api/collections/{slug}` | Collection with paginated `data.products` and top-level `meta` |

Products, carts and new orders use BDT. Prices are stored in poisha and sent as decimal strings. The sample pack prices are illustrative. The default band cutoffs in `STORE_BDT_PRICE_BREAKS` are 250, 500 and 1000 taka. Empty cutoffs hide the price filter.

For an existing unchanged local sample catalog, run `php artisan db:seed --class=BdtDemoPriceSeeder` once. It matches the original IDs, SKUs, prices and regular prices, skips custom prices and preserves stock and historical orders. Review any customized prices manually before checkout. Existing carts show price changes.

Lists accept `page` (default 1) and `per_page` (default 12, maximum 48). Product listings, including collection contents and recommendations, support these additional filters.

- `q` for a case-insensitive substring of the name or description.
- `sort` with `default`, `price-asc`, `price-desc` or `name-asc`. Product ID breaks ties.
- Repeated `price_ranges[]` with `0-250`, `250-500`, `500-1000` or `1000+`. Encode the plus as `%2B`. Any selected range matches. The lower limit is inclusive and the upper limit exclusive.

The first pack determines the listing price, including for filtering. The `all` and `sale` slugs are dynamic. A discount on any pack qualifies for Sale.

```sh
curl -g 'http://localhost:8000/api/collections/all?price_ranges[]=0-250&price_ranges[]=1000%2B&sort=price-desc&per_page=2&page=2'
```

The sample returns Golden Raisins and Spicy Chanachur, with five matches overall.

## Browser contract

Send credentials, an Origin or Referer matching the storefront or admin app, and `Accept: application/json`. Before writes, request `GET /sanctum/csrf-cookie` on the API origin and mirror the URL-decoded XSRF-TOKEN cookie into X-XSRF-TOKEN. The [Axios client](../store-web/src/lib/api.ts) handles this.

| Endpoint | Request | Success |
| --- | --- | --- |
| POST /api/register | name, email, password and password_confirmation | 201 with signed-in user |
| POST /api/login | email and password | 200 with signed-in user |
| GET /api/user | session cookie | 200 with current user |
| POST /api/logout | session cookie and CSRF header | 204 |
| POST /api/staff/login | staff email and password | 200 with staff identity, role and abilities |
| GET /api/staff/me | session cookie | 200 with staff identity, role and abilities |

For the [staff app](../store-admin/README.md), add `ADMIN_URL=http://localhost:3001` and include `localhost:3001` in `SANCTUM_STATEFUL_DOMAINS`. Staff login has a separate five-attempt limit per minute and skips guest cart merging. Staff reads return 403 for customers. Staff login and registration return 409 when signed in. Storefront login returns 409 when switching users. Sign out explicitly before switching accounts. The two apps share a session in the same browser profile.

User responses have the shape `{"data":{"id":1,"name":"Test Customer","email":"buyer@example.test"}}`. Login and registration share a five-request limit per minute per guest IP. Expect 401 for invalid credentials or missing identity, 403 for a missing first-party session on public auth writes, 419 for a CSRF mismatch, 422 for validation and 429 for throttling.

For deployment, configure HTTPS, `APP_DEBUG=false`, `SESSION_SECURE_COOKIE=true`, exact `FRONTEND_URL` and optional `ADMIN_URL` origins without trailing slashes and comma-separated `SANCTUM_STATEFUL_DOMAINS` hosts with ports where applicable. For trusted sibling subdomains set a shared `SESSION_DOMAIN`. Verify cookies and preflight from the deployed origin.

## Session carts

Use the same credentials and CSRF handshake as login. Laravel resolves the owner from the first-party session. Each successful request returns HTTP 200 with the complete cart under `data`. An empty response looks like `{"data":{"id":9,"currency":"BDT","items":[],"total":"0.00"}}`.

| Request | Body or behavior |
| --- | --- |
| GET /api/cart | Load or create the visitor's cart |
| POST /api/cart/items | `{"product_id":1,"variant_id":1,"quantity":2}` adds two units to any existing quantity |
| PATCH /api/cart/items/{itemId} | `{"quantity":1}` sets the new quantity |
| DELETE /api/cart/items/{itemId} | Remove the line by cart item ID |

All seeded products require a specific pack. Send positive JSON integers. A missing or mismatched pack returns 422. An unknown or unowned line returns 404. Increasing the combined quantity beyond stock returns 409 with `code: stock_conflict` and `available`. Adding to the cart never reserves inventory.

Line `price` is the current unit price. `price_changed` compares it with the last successful add or quantity edit. Withdrawn products retain their last quote and show an unavailable placeholder. The cart total includes all requested units, even when a line needs review.

Successful registration and login consume the guest cart once. Duplicate packs combine without silently dropping units. Lines above stock have `stock_conflict: true` and can be reduced incrementally or removed. Checkout rejects unresolved conflicts. Logout ends the session and keeps the account cart for the next login. The storefront should discard persisted state on logout and fetch the cart after sign-in.

## Checkout and customer orders

Default checkout creates **test orders** without collecting money. The sample BDT catalog has zero shipping, discounts and tax by default. See [operations and bKash](OPERATIONS.md) for quote acceptance, access control, payment states, refunds and sandbox setup. New checkout is disabled in production.

For a priced checkout, send `POST /api/checkout/quote` with an empty JSON object. Display the response and include its `quote_id` in the order body after acceptance. Once requested, only the latest matching quote can be accepted. Legacy merchandise-only test clients can omit the ID if no quote was issued. The storefront always requests a quote.

Run `php artisan migrate` on an existing development installation. All order endpoints require a signed-in session. Use the same CSRF handshake as other writes.

| Request | Result |
| --- | --- |
| POST /api/orders | 201 for a new order, 200 for a successful replay |
| GET /api/orders?page=1&per_page=12 | Customer's orders newest first, with pagination metadata. Maximum 48 per page. |
| GET /api/orders/recovery | Send the UUID in the Idempotency-Key header. Returns the signed-in customer’s receipt, 404 if no completed order is visible or 422 for an invalid header. |
| GET /api/orders/{id} | Customer's receipt, or 404 for missing or inaccessible orders |

Send a fresh UUID in the `Idempotency-Key` header for each new purchase. The request body matches the [checkout form](../store-web/src/components/storefront/CheckoutForm.tsx).

```json
{"name":"Test Customer","email":"buyer@example.test","address":"1 Example Road","quote_id":"b12fe372-2bf3-4f27-814b-10732b86b7bb"}
```

The server reads the signed-in customer's cart, locks the selected packs in ID order and validates stock, publication and quoted prices. A single transaction records the order, immutable item snapshots and inventory movements, decrements stock and clears the cart. Responses include `data.id`, `status`, `currency`, `total`, `created_at` and `items`. The saved contact and shipping details stay out of the JSON response. Item prices, images and availability reflect the purchase snapshot.

If the response is lost, check recovery first. A 404 can mean the original request is still in flight. Use the same key, quote ID and contact details for any retry. The server recovers the receipt before inspecting the current cart, so it leaves newly added items untouched. Completed keys are scoped to one account and currently retained with the order. A new purchase needs a new key even with identical contact details. The storefront retains pending keys in tab-scoped session storage until resolution.

Invalid contact fields or a missing or malformed UUID return 422. Conflicts return 409 with a machine-readable `code`. Failed transactions leave the cart intact and release any new key claim.

| Code | Recovery |
| --- | --- |
| `quote_changed` | Fetch a fresh quote and ask the customer to review the totals. |
| `zero_total` | A bKash order must have a positive payable amount. |
| `empty_cart` | Refresh the cart and add items. |
| `stock_conflict` | Review `item_id` and `available`, then reduce or remove the affected line. |
| `price_conflict` | Refresh the cart, show the new price and confirm it by patching the line with the accepted quantity. |
| `idempotency_conflict` | Recover the original receipt using the original details before starting a new purchase. |
| `total_limit` | Reduce quantities to stay within the supported order total. |

## Verification

Use a local, disposable `ecomart_test` database. The suite rebuilds its schema and runs two independent PHP processes against it for checkout races. Never point tests at production. Clear cached configuration before testing.

```sh
composer validate --strict
vendor/bin/pint --test
php artisan route:list
composer test
bash tests/Browser/run.sh
```

The last command uses Playwright and Chromium installed through [store-web setup](../store-web/README.md). It starts a blank origin on localhost port 13000 and a real Laravel server on port 18001. It creates a disposable customer and checks CSRF rejection, registration, reload, logout, reuse of invalidated cookies, login, guest cart merging, stock conflicts, cart edits, quote acceptance, customer denial on staff routes, test checkout, retry after reload and private order history. Each successful browser run consumes one seeded pack in the test database. It exercises the API independently of the Next.js UI. Server logs appear in `storage/logs/browser-server.log`.
