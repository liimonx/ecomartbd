# Ecomart storefront and API integration

**First milestone** — A shopper opens a real product in Next.js, adds a pack as a guest, signs in, reviews a Laravel quote, places one USD test order and sees the same receipt after reload. PostgreSQL records one stock deduction. The browser uses the actual storefront throughout.

**Scope** — Keep the existing Next.js routes, Atomix components, Axios client and Zustand store. Laravel owns identity, product visibility, pricing, stock, order acceptance and payment state. Connect the customer journey first. A staff console and production payments are separate release decisions.

## Current connections

| Area | What works in the code today | Integration work |
| --- | --- | --- |
| Catalog | [Laravel routes](store-api/routes/api.php) supply navigation, categories, listings, product details and recommendations. The [sample catalog](store-web/tests/catalog.ts) is test-only. | Search, filters, sorting and pagination use shareable URLs. |
| Identity | The [shared session boundary](store-web/src/components/account/SessionBoundary.tsx) restores identity, refreshes other tabs and supports login, registration and logout. | Return to the requested checkout after login and review the merged cart. |
| Cart and contact | The [cart store](store-web/src/store/cartStore.ts) uses Laravel totals and conflict flags. The [contact form](store-web/src/app/%28storefront%29/contact/Contact.tsx) verifies the receipt and shows field errors. | Keep cart review aligned with checkout quotes. |
| Checkout | [CheckoutForm](store-web/src/components/storefront/CheckoutForm.tsx) posts contact details and holds a retry key in memory. | Display the accepted quote, recover interrupted orders and distinguish pending payment from confirmation. |
| Orders | [Orders.tsx](store-web/src/components/account/Orders.tsx) already requests history and detail. | Extend the existing views with currency, totals, fulfillment, tracking, payment and refund states. |
| bKash | The [sandbox adapter](store-api/app/Services/BkashGateway.php) has simulated gateway coverage. | Verify merchant sandbox behavior on HTTPS with BDT prices before exposing payment. |

## Work sequence

### 1. Establish a reproducible connection

- [x] Follow the [API setup](store-api/README.md) and [web setup](store-web/README.md). Configure persistent PostgreSQL locally with separate development and disposable test databases. Run migrations and seed an empty development catalog. Never reset an existing store to load fixtures.
- [x] Use `http://localhost:3000` for Next.js, `http://localhost:8000` for Laravel and `NEXT_PUBLIC_API_URL=http://localhost:8000/api`. Align `FRONTEND_URL` and Sanctum stateful hosts including ports. Keep bKash off and rates zero for the first milestone.
- [x] Create a server-only catalog client with an optional private `STORE_API_URL` for internal networking. Default to the public API base. Use anonymous, uncached GETs. Keep private calls in the existing browser client with credentials, JSON and the origin-root `/sanctum/csrf-cookie` handshake.
- [x] Update [shared types](store-web/src/lib/types.ts), runtime checks, [fixtures](store-web/tests/fixtures.ts) and [contract notes](store-web/docs/laravel-api.md) together. Separate collection summaries from details and historical order lines from live cart items. Include pagination, quote totals, currency, status fields and structured error codes. Correct stale backend and placeholder descriptions in the web docs.

**Pass** — A Next.js server read resolves Medjool Dates. A browser on the storefront origin can establish a guest session, read an empty cart, register and retrieve the same user after reload. An unavailable API produces a retry state.

**Verified locally** — The [connection smoke test](store-web/integration/connection.spec.ts) exercises a real Next.js server and Laravel on isolated ports. It checks offline recovery, catalog freshness, shared filters, session restoration, guest merges, cross-tab account switching and contact receipts. The [backend workflow](.github/workflows/backend.yml) runs this separately from the isolated web suite.

### 2. Replace the runtime catalog

- [x] Fetch `GET /collections` for navigation and footer, and reuse the live `GET /collections/featured` pattern from the home row. Pass data into the existing client components. Supply [category tiles](store-web/src/components/storefront/HomeSections.tsx) with a category indicator and nullable thumbnail derived from a visible product. Provide an empty-image fallback and avoid a request per tile.
- [x] Read `GET /collections/{slug}` using `data.products` and top-level `meta`. Enable navbar search through `/collections/all?q=…`. Map URL state to `q`, `sort`, repeated `price_ranges[]`, `page` and `per_page`. Encode the plus in `8+` as `%2B`. Reset page on filter changes and use server totals. Remove filtering and sorting of individual result pages in the browser.
- [x] Use `GET /products/{slug}` and `GET /products/{slug}/related` in parallel. Preserve recommendation order. For recently viewed products, store up to five slugs and fetch those details on demand. Skip missing entries and retire the old ID-only storage format. Keep images relative to the storefront where applicable.
- [x] Render a missing page only when the primary resource returns 404. Keep optional recommendation failures local. Cover empty results, out-of-stock variants, timeouts and unavailable images.

**Verified locally** — A catalog edit appears after refresh without rebuilding Next.js. The 500 g Dates discount and unavailable 1000 g pack match Laravel. A copied filtered URL and browser back navigation restore the same results.

### 3. Synchronize identity and cart

- [x] Bootstrap `GET /user` once in a shared client boundary for both route groups. Treat 401 there as a guest. Then load `GET /cart`. Hide stale persisted counts until confirmed. Use the same session state for navbar, cart and checkout.
- [x] On successful login or registration, refetch the cart Laravel merged. Never re-add guest items. Restore a validated internal return path such as `/checkout`. On `POST /logout`, clear private state, invalidate pending reads and load a clean guest cart. Refresh other open tabs on identity changes.
- [x] Submit actual pack IDs and integer quantities. Use the complete response to each add, PATCH or DELETE. Show `price_changed` and `stock_conflict`. Allow reductions and removal of unavailable lines. Preserve the last confirmed state on failure and refresh on conflict.
- [x] Confirm contact submission returns 201 with `data.received`. Show field errors on 422 and recovery guidance on 419 or 429. Avoid automatic retries of non-idempotent writes.

**Verified locally** — Two guest units plus two account units of a three-stock pack produce one line with four units and a warning. Reducing to three clears the warning. Switching accounts never exposes the previous cart or orders.

### 4. Quote, submit and recover orders

- [ ] Require sign-in before entering checkout. Load the confirmed cart, then send `POST /checkout/quote` once per review. Deduplicate concurrent calls because Laravel replaces the active quote on every request. Display subtotal, discount, shipping, tax, currency and total from the response. Disable submission while invalid or changing.
- [ ] Submit name, email, address and accepted `quote_id` to `POST /orders` with a fresh UUID `Idempotency-Key`. Keep that key and quote ID stable through uncertain outcomes. Handle 201 and replayed 200 identically. Refresh the server cart after success so recovering an older order cannot erase a newer cart.
- [ ] **Recovery dependency** — Add an authenticated, owner-scoped Laravel lookup for a completed checkout by retry key, sent in a header. Store only the key, quote ID and account ID in tab-scoped storage. On reload, resolve an outstanding attempt before fetching another quote or redirecting an empty cart. Keep contact details out of persistent storage. A missing result can mean the request is still in flight. Offer retry using the original key and matching details, and never silently issue another purchase.
- [ ] Map 409 by code. Refresh and require review for changed quotes, stock or prices. Resolve an idempotency conflict against the original receipt. Preserve form values on validation failure. A new accepted purchase gets a new key.
- [ ] Extend `GET /orders?page=N` and `GET /orders/{id}` views with the stored breakdown, payment and fulfillment states, tracking and cancellation or refund progress. Keep original snapshot prices and currency. Restore the requested order after login and handle inaccessible IDs as missing.

**Pass** — Drop the first successful response, reload and recover the same receipt. Verify one order, one movement per pack and no second decrement. A stale quote from another tab requires review. A second account cannot read the order or recover its key.

### 5. Connect bKash separately

- [ ] Keep the USD test path until the first milestone passes. Agree on actual BDT prices, delivery rules, discount and tax rates. Add public currency and price-band metadata to Laravel for catalog and cart display. Replace hard-coded dollar formatting across cards, product pages, cart, checkout and orders. Changing the currency setting does not convert prices.
- [ ] For a `pending_payment` order, call `POST /orders/{id}/bkash` and redirect to the returned hosted checkout URL. Handle timeouts by reading the existing order. Offer payment resumption only in an eligible state. Keep credentials and payment verification in Laravel.
- [ ] On return to `/orders/{id}`, reload the private order. Only verified payment state establishes payment success. Show pending, cancelled, refund due, refunding and refunded states. Provide bounded refresh and manual retry for unresolved outcomes.
- [ ] Follow the [operations guide](store-api/OPERATIONS.md) on HTTPS staging. Verify duplicate callbacks, cancellation before shipment, one stock restoration and a full sandbox refund. Use staff endpoints to exercise these transitions without requiring an admin UI.

**Pass** — A verified sandbox payment and refund reconcile with the same customer order and inventory records. Production checkout remains disabled pending a separate launch review.

## Testing and rollout

| Check | How to run or implement | Evidence |
| --- | --- | --- |
| Laravel regression | In `store-api`, run `composer test`, `vendor/bin/pint --test` and `bash tests/Browser/run.sh` against disposable data. | Provider simulations, ownership, stock races and API browser checks pass. The browser harness uses a blank origin. |
| Isolated web regression | Keep `npm run check` in `store-web`. Extend the [HTTP fixture server](store-web/tests/catalog-server.mjs) when adding more Next.js server reads. Browser interception in [fixtures.ts](store-web/tests/fixtures.ts) cannot intercept server reads. | Existing responsive, accessibility and failure cases stay deterministic with Laravel offline. |
| Full application | Expand the separate Playwright integration suite and CI step with the full purchase journey. Build again with the live API base, using matching localhost ports. Avoid the mock build, blocked network fixture and shared mutable inventory between tests. | Run the first milestone on desktop and mobile without API interception. Verify login redirects, keyboard navigation, quotes, reload recovery and receipt ownership. |
| Staging | Use isolated HTTPS hosts and sandbox credentials. Check cookie flags, CORS preflight, error alerts, backup restoration and rollback. | Record results separately from local and simulated tests. |

**Delivery order** — Land the connection and test harness first. Catalog and session work can then proceed independently. Merge both before checkout acceptance tests. Defer payment enablement until the test-order journey passes. If rollout fails, disable new payment starts, preserve outstanding attempts and restore the previous compatible web build. Keep order and payment records intact.
