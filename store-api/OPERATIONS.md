# Store operations and bKash sandbox

Run `php artisan migrate` after installing the locked dependencies. Existing orders retain their previous total as the merchandise subtotal and start as unpaid test orders. Existing users default to customer. No account is automatically promoted.

## Staff access

On a trusted server console, verify the intended account and use `php artisan store:role operator@example.test inventory`. This replaces the account's role. Use `customer` to remove staff rights. The `admin` role can use every staff route. Browser requests use the existing Sanctum session and CSRF flow. No HTTP endpoint grants roles.

Paths below are relative to `/api/staff`. Send a nonempty `reason` of up to 255 characters for changes. Keep private customer information out of reasons.

| Role | Request | Fields or result |
| --- | --- | --- |
| catalog | PATCH /products/{id} | One or more of `name`, `description`, `published` |
| catalog | PATCH /variants/{id}/price | Integer `price_minor` and `regular_price_minor`. Send null for the latter to remove a sale. |
| inventory | POST /variants/{id}/adjustments | Signed integer `delta` and `expected_stock`. Stale counts and negative results return 409. |
| fulfillment or finance | GET /orders | Paginated newest first. Supports `payment_status` and `fulfillment_status` filters. |
| fulfillment | GET /orders/{id}/shipping | Shipping contact, address and tracking number |
| fulfillment | PATCH /orders/{id}/fulfillment | `status` and a required `tracking_number` when shipping |
| finance | POST /orders/{id}/refund | Full refund of a cancelled, paid bKash order |
| finance | POST /orders/{id}/reconcile | Query the existing payment or refund with an empty JSON object |
| admin | GET /audit | Staff actions, reasons and before/after values |

Only confirmed orders move from `unfulfilled` to `packed`, then `shipped`, then `delivered`. Delivery completes the order. Repeating the current state has no additional effect. A shipped order cannot be cancelled under this initial policy.

Order placement deducts stock once, including for pending payments. Cancellation before shipping reverses each original sale once through `stock_adjustments`. A cancelled unpaid order becomes void. A cancelled paid order requires a separate finance refund. Refunds never restock a second time. Pending stock holds have no automatic expiry yet. Review abandoned orders manually. Resolve an in-flight payment before cancelling.

## Quote calculation

The server charges flat shipping in minor units using `STORE_SHIPPING_MINOR`. It applies `STORE_DISCOUNT_BPS` to the merchandise subtotal, then `STORE_TAX_BPS` to discounted merchandise, excluding shipping. Rates range from 0 through 10000 basis points, where 100 is 1%. Round each result half up to the nearest minor unit. These are test assumptions awaiting business approval.

1. Sign in and send `POST /api/checkout/quote`. Display the returned subtotal, shipping, discount, tax, total, currency and payment method. A quote does not reserve inventory.
2. On acceptance, send the returned `quote_id` with the name, email, address and UUID retry header in the [order contract](README.md#checkout-and-customer-orders). Include the same ID and key when recovering a lost response.
3. A changed cart, price or total can return 409. Fetch a new quote and show the changes before resubmission. The server keeps one active quote per cart. A completed order clears that quote.

## bKash hosted checkout

The adapter targets [bKash tokenized checkout](https://merchantdemo.sandbox.bka.sh/) in checkout-only mode, using the v1.2.0-beta sandbox API. The [PHP checkout example](https://github.com/bKash-HSL/Checkout-URL-PHP/blob/main/payment.php) and [tokenized API reference](https://cmedbd.com/cmed-admin/upload/attachment/b1ea130745de6260d61f1fadeb924120.pdf) informed the request fields. Confirm the version and hosted domain provisioned to your merchant account before testing. No production gateway endpoint is configured.

### Configuration

- Use an isolated non-production installation with a publicly reachable HTTPS `APP_URL` at the API origin and the correct `FRONTEND_URL`. Disable debug output. Configure HTTPS session cookies and credentialed CORS as in the [setup guide](README.md).
- The catalog uses BDT only. Replace the demo prices with approved prices in poisha before launch. Set approved whole-taka cutoffs in `STORE_BDT_PRICE_BREAKS` and check `GET /api/catalog/settings`. Set flat shipping in minor units and discount and tax in basis points. Tax applies to discounted merchandise.
- Store sandbox values for `BKASH_USERNAME`, `BKASH_PASSWORD`, `BKASH_APP_KEY` and `BKASH_APP_SECRET` in server secrets. Keep them out of browser variables, commits and logs. Set `BKASH_SANDBOX_ENABLED=true` only for the isolated integration. Clear cached configuration after local changes.
- The default is disabled. Leave gateway calls disabled for local development. Production rejects new checkout until live sales are implemented.

### Payment and recovery

1. A quoted bKash order starts in `pending_payment`. HTTP 201 means the order was saved. Show a payment step while it remains pending.
2. The owner sends `POST /api/orders/{id}/bkash` and navigates to `data.checkout_url`. Only the hosted bKash page handles wallet credentials. Repeat starts reuse the saved URL.
3. bKash returns to `GET /api/payments/bkash/{reference}`. Laravel matches the reference and payment ID. A successful browser return prompts server execution. Confirmation requires a completed gateway result with matching payment ID, invoice, amount, currency and a transaction ID. A failed or cancelled browser return leaves the order pending for review.
4. After the redirect to `/orders/{id}`, load the authenticated order. Show success only for a verified paid order. The storefront checks unresolved orders three more times with increasing delays and provides a manual refresh. A pending order can resume hosted checkout. Verification and refunds never start a second payment.
5. After an uncertain execution, the API queries the stored payment. Finance can reconcile unresolved payments through the staff route. Orders in `executing` or `refunding` must be reconciled before further action. Do not issue a new charge or refund when the previous result is unknown. Investigate persistently unresolved operations with the merchant dashboard.
6. A paid cancellation enters `refund_due`. Finance submits a full refund once. Subsequent reconciliation checks the original transaction, amount, currency and refund reference before marking it refunded. Partial refunds and returns after shipment remain open.

## Release checks

The local tests simulate provider calls. Run `composer test` on the dedicated test database and `bash tests/Browser/run.sh` for Chromium. That browser test keeps the gateway disabled. The separate storefront integration suite uses a local-only PHP router, synthetic BDT prices, simulated bKash responses and the real staff cancellation and refund routes. It does not verify a merchant account. A local offline PostgreSQL copy was started separately and verified for order totals, movement counts, stock and migration count. Rolling back and reapplying the two migrations was tested on a disposable copy only. Rolling them back removes Phase 5 data.

Before launch, exercise the merchant sandbox using the deployed callback origin. Check success, cancel, failed verification, duplicated callbacks, interrupted execution, refunds and reconciliation. Compare receipts, provider transaction references and stock movements. Verify actual staging cookies, preflight and account isolation. Test an alert for gateway errors and prolonged pending states. Restore a staging backup in isolation and rehearse code rollback with data preserved. Confirm shipping, taxes, discounts, staff policies, payment hold expiry and refund rules before enabling live sales.
