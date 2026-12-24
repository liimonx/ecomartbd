# Laravel API contract for the Ecomart storefront

The [Laravel routes](../../store-api/routes/api.php) and [resource schemas](../src/lib/types.ts) describe the running contract. Keep the typed [fixtures](../tests/fixtures.ts), [web tests](../tests/contracts.spec.ts) and Laravel feature tests aligned with changes. The [integration plan](../../INTEGRATION_PLAN.md) tracks UI work separately.

## Transport and identity

- Paths below are relative to the public API base, normally `http://localhost:8000/api`. Send JSON with `Accept: application/json`. Never redirect API errors to an HTML login page. Successful resources use `{ "data": ... }`, lists also include `meta`. IDs are positive integers, times are ISO 8601 UTC, monetary amounts are decimal strings. Use one agreed currency per cart and order. Catalog products and carts report their currency. Historical orders keep their original currency.
- Before POST, PUT, PATCH or DELETE the browser requests **GET /sanctum/csrf-cookie** at the API origin with no API prefix. Return 204 and issue the session and XSRF cookies. Example for `https://api.example.test/api` is `https://api.example.test/sanctum/csrf-cookie`. The browser sends credentials and Axios mirrors the readable XSRF token in `X-XSRF-TOKEN`. Session cookies must be HttpOnly. Configure HTTPS and Secure cookies for deployment.
- Configure [Sanctum SPA authentication](https://laravel.com/docs/13.x/sanctum) for first-party hosts, with frontend ports in the stateful list and an appropriate shared cookie domain. Allow only trusted credentialed CORS origins, OPTIONS and the required verbs and headers, including `Content-Type`, `X-XSRF-TOKEN` and `Idempotency-Key`. Rotate sessions at login and invalidate them at logout. Rate-limit login and registration.
- Resolve cart and order ownership on the server. Never accept an owner ID, price or total as authority. Apply policies, Form Requests, transactions for stock and order changes, and explicit API Resources. Keep private responses out of shared caches.

## Endpoints

Client rows have a storefront caller. Available rows are implemented in Laravel and still need UI integration. The [server catalog client](../src/lib/catalogApi.ts) sends uncached anonymous reads. It uses the private `STORE_API_URL` when set, then `NEXT_PUBLIC_API_URL`, then the local default. Neither base should contain credentials.

| Caller | Request | Expected success |
| --- | --- | --- |
| Client | POST `/login` with email and password | 200 with User and session |
| Client | POST `/register` with name, email, password and password_confirmation | 201 with User and session |
| Client | GET `/user`, POST `/logout` | 200 with User, 204 on logout |
| Client | PATCH `/user` with name, email and current_password when changing email | 200 with updated User. Changing the email resets email verification. |
| Client | PATCH `/user/password` with current_password, password and password_confirmation | 204 with a regenerated session |
| Client | GET `/catalog/settings` | Public currency and ordered price bands with key, minimum and nullable maximum |
| Available | GET `/products?q=dates&sort=price-asc&page=1&per_page=12` | 200 with Product list and pagination |
| Client | GET `/products/{slug}`, GET `/collections/{slug}` | 200 with Product or Collection, 404 when absent |
| Client | GET `/cart` | 200 with current Cart including empty items |
| Client | POST `/cart/items` with product_id, required variant_id and positive integer quantity | 200 with complete updated Cart |
| Client | PATCH `/cart/items/{itemId}` with quantity, DELETE `/cart/items/{itemId}` | 200 with updated Cart for both, not 204 |
| Client | POST `/orders` with name, email, address, `quote_id` and Idempotency-Key header | 201 with Order, 200 for original order on replay. Check payment state separately |
| Client | GET `/orders/recovery` with Idempotency-Key header | 200 with the customer’s receipt or 404 when no completed order is visible |
| Client | GET `/orders?page=1`, GET `/orders/{id}` | 200 with paginated authorized orders or one authorized Order |
| Client | GET `/collections/featured?per_page=5` | Featured row from `data.products` with top-level pagination |
| Client | GET `/collections`, GET `/products/{slug}/related` | Paginated collection summaries or ordered product recommendations |
| Client | POST `/contact` | 201 with `data.received` set to true |
| Client | POST `/checkout/quote` | Signed-in price review with `quote_id`, currency, payment method and decimal breakdown |
| Client | POST `/orders/{id}/bkash` | Sandbox hosted checkout URL for an eligible pending order |

### Examples

For login, send `{"email":"buyer@example.test","password":"example-only"}`. Return a JSON user even when setting cookies. The frontend validates the user, discards the old cart and reads the merged cart from Laravel. Login and registration accept a `returnTo` path for checkout, cart or orders. Other values return home. Logout clears private state and fetches a fresh guest cart.

On startup the root client boundary reads `/user` before `/cart`. A 401 on the identity read means guest. Cart contents stay in memory. Identity changes abort obsolete reads and notify other tabs over BroadcastChannel without sending user or cart details. Cart conflicts trigger a read, never a repeated write.

```json
{"data":{"id":7,"name":"Test Customer","email":"buyer@example.test"}}
```

Collection summaries contain `id`, `name`, `slug`, `is_category` and nullable `thumbnail`. Laravel reserves `all`, `featured`, `best-sellers`, `new` and `sale` for navigation. Other published collections appear as categories. The thumbnail prefers the second photo of the first visible member with images. The storefront supplies a pantry image when needed. Details add `products`. Listings include `meta.current_page`, `last_page`, `per_page` and `total`. Search uses `q`. Sorting accepts `default`, `price-asc`, `price-desc` and `name-asc`. Filter the first pack price using repeated `price_ranges[]` keys from `data.price_bands`. The default BDT keys are `0-250`, `250-500`, `500-1000` and `1000%2B`. Each lower bound is inclusive and each upper bound exclusive.

Add a pack with `{"product_id":1,"variant_id":1,"quantity":1}`. An empty cart returns `{"data":{"id":9,"currency":"BDT","items":[],"total":"0.00"}}`. The cart includes live `price_changed` and `stock_conflict` flags per line. Historical order items have no cart flags. Registration and login merge the guest cart once. Checkout requires sign-in.

After confirming the cart, request one quote and display its subtotal, discount, shipping, tax, currency and total. Submit the accepted `quote_id` with name, email and address. A new purchase uses a fresh UUID in the `Idempotency-Key` header. Refresh the cart on a changed quote, price or stock before accepting another purchase.

The browser records only the key, quote ID and account ID in session storage before sending the order. On reload, check the authenticated recovery endpoint before issuing a quote, even for an empty cart. A missing receipt may still be committing. Offer an explicit status check or retry with the same details, quote ID and key. On an idempotency conflict, look up the original order. After a successful response, reload the server cart and open the receipt. Both order screens display snapshot prices and currency, the cost breakdown, payment, fulfillment and tracking details.

Orders include `currency`, `subtotal`, `shipping`, `discount`, `tax`, `total`, `payment_method`, `payment_status`, `fulfillment_status` and nullable `tracking_number`. Order creation alone does not establish payment success. Only BDT orders for bKash in the pending payment state with payment pending and fulfillment unstarted can open hosted checkout. A failed start returns to the private order. The order page reads status again after 3, 6 and 12 second delays while unresolved, then waits for manual refresh. It never treats a callback query parameter as payment evidence. See [Laravel operations](../../store-api/OPERATIONS.md) for payment configuration and restrictions.

## Failure responses and contract checks

| Status | JSON example or handling |
| --- | --- |
| 401 / 403 | Missing authentication or forbidden operation. Do not disclose another user's record. |
| 404 | Missing product, collection or inaccessible order. |
| 409 | `{"message":"Stock changed.","code":"stock_conflict","available":0}` |
| 419 | Expired CSRF or session. Retry only through a fresh cookie handshake. |
| 422 | `{"message":"Invalid input.","errors":{"quantity":["Check the submitted value."]}}` |
| 429 / 5xx | Throttling or server failure. Preserve the last confirmed state and allow recovery. |

On staging, verify cookie attributes and preflight from the actual storefront domain. Run success, invalid input, expired session, two-account isolation, insufficient inventory, lost response and concurrent replay cases. Confirm exact order count and stock deltas in Laravel. Browser interception cannot establish these results.

Machine-readable 409 codes include `empty_cart`, `stock_conflict`, `price_conflict`, `quote_changed`, `idempotency_conflict`, `total_limit` and `zero_total`. Preserve the confirmed state on malformed or unsuccessful responses. See the [API guide](../../store-api/README.md) for recovery behavior.
