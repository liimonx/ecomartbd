# Ecomart deployment plan

**First release target — private HTTPS staging for all three apps.** Promote a tested Git revision to production only after the release checks below. Live sales are a separate decision. No hosting account, registered domain or production payment credentials are assumed.

## 1. Agree on the deployment shape

Use one Linux application host per environment for the first rollout, with a TLS reverse proxy, PHP-FPM and two supervised Next.js processes. Use a separate managed PostgreSQL database per environment. This keeps the first release small. One application host is a single point of failure. If downtime during host failure is unacceptable, provision a second host and a load balancer before launch.

| Service | Proposed runtime | Exposure and responsibility |
| --- | --- | --- |
| [store-api](store-api/README.md) | PHP 8.4, Composer 2, PDO PostgreSQL, mbstring, Argon2id | Laravel serves JSON and Sanctum sessions through the proxy. Serve only the `public/` directory. |
| [store-web](store-web/README.md) | Node 24, npm, Next.js on loopback port 3000 | Public storefront, server-rendered catalog, static product images, cart and account pages |
| [store-admin](store-admin/README.md) | Node 24, npm, Next.js on loopback port 3001 | Staff-only host, including its API paths. Restrict the whole host through an identity-aware access gateway or VPN. |
| PostgreSQL | PostgreSQL 17 to match CI | Private networking, encrypted connections, backups and point-in-time recovery. Stores commerce data, staff actions, sessions and cache locks. |

Use supported patched runtime builds and validate them in CI. The current Node pin in both apps is 24.2.0. Review that pin before deployment. No active scheduled tasks or queued business jobs were found. Add worker supervision when a feature actually dispatches work. Contact submissions currently go into the database. Assign an operator to review them.

**Decisions before provisioning** — Confirm the domain and DNS owner, hosting budget, region and latency from Bangladesh, recovery objectives, on-call owner, and the staff access method. Select a backup retention policy and document who can restore data.

## 2. Route requests and isolate sessions

Use the example hosts below as placeholders. Keep staging on a separate site with its own keys, data, users, certificates and access rules. Use distinct hostnames for staff and shoppers even though the same Laravel release serves both.

| Environment | Storefront and callback host | Staff host |
| --- | --- | --- |
| Staging | `shop.ecomart-staging.example` | `admin.ecomart-staging.example` |
| Production | `shop.ecomart.example` | `admin.ecomart.example` |

Each browser sends API requests to its **own origin**. Keep the API upstream private and preserve the original path, including `/api`. Match routes in this order.

| Host | Path | Destination |
| --- | --- | --- |
| Shop | `/api/recent/*` | [Next.js recently viewed handler](store-web/src/app/api/recent/[slug]/route.ts), before the Laravel catch-all |
| Shop | `/api/staff` and descendants | Reject at the edge |
| Shop | `/sanctum/csrf-cookie` and remaining `/api/*` | Laravel, including `GET /api/payments/bkash/{reference}` |
| Admin | `/sanctum/csrf-cookie`, `/api/staff/*`, `/api/logout` | Laravel, behind staff access controls |
| Admin | Other `/api/*` | Reject |
| Both | Everything else, including `/_next/*` | The corresponding Next.js process |
| Internal probes | `/up` | Laravel directly, without exposing a public diagnostics service |

- Use host-only session and XSRF cookies. Reject unexpected Host values and cross-origin browser calls between the two API surfaces. Keep Laravel's role and write gates enabled. Test the two sessions in one browser profile. The current admin sign-out dialog and access-denied copy assume shared localhost cookies. Update them for isolated hosts before rollout.
- **Required change before same-origin staging** — [Admin headers](store-admin/next.config.ts) currently set `no-referrer`. Same-origin GETs may omit Origin, and [Sanctum](https://laravel.com/docs/13.x/sanctum#spa-authentication) needs Origin or Referer to recognize the frontend. Set an origin-only [referrer policy](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Referrer-Policy) such as `strict-origin` on the app documents. Verify session reads on both hosts after reload. Do not synthesize a trusted Origin for arbitrary requests. Retain the callback's own restrictive policy.
- Terminate TLS at the edge, forward the correct host, scheme and client IP, and configure Laravel to trust only the actual proxy. Verify throttling sees separate client IPs. Bypass caching for staff pages, API responses, CSRF, private storefront pages and responses setting cookies. Cache fingerprinted static assets. Redact callback URLs, query strings, cookies, request bodies and credentials in logs.
- Keep staging private. For the merchant sandbox, permit the exact HTTPS callback and ensure the returning shopper can reach the receipt page. Never expose the test router or a staging-wide bypass.

## 3. Prepare a reproducible release

- [ ] Commit the intended API changes, the complete `store-admin` tree including its lockfile, and [.github/workflows/admin.yml](.github/workflows/admin.yml). These were uncommitted at planning time. Check a fresh clone for missing files. Exclude secrets, dependencies, build outputs, local databases and logs.
- [ ] Run [backend](.github/workflows/backend.yml), [storefront](.github/workflows/frontend.yml) and [dashboard](.github/workflows/admin.yml) CI on the same revision. Keep each job's disposable PostgreSQL service isolated. Serialize suites sharing `ecomart_test`. Never run migration-resetting tests on deployed data.
- [ ] Prepare a versioned release directory or immutable image for each app. Record the Git SHA, runtime versions, artifact digests, configuration revision, migration list and previous working release. Test builds embed simulated API URLs. Create fresh deployable builds per environment because [Next.js public variables are fixed at build time](https://nextjs.org/docs/app/guides/environment-variables#bundling-environment-variables-for-the-browser).
- [ ] Store environment secrets outside Git. Create one stable Laravel `APP_KEY` per environment and protect its backup. Supply database credentials and provider secrets only to Laravel. Use a migration role for schema changes and a restricted runtime database account.

### Configuration matrix

Substitute the exact HTTPS origins from section 2 for `SHOP` and `ADMIN`. Omit trailing slashes. See [API](store-api/.env.example), [storefront](store-web/.env.example) and [dashboard](store-admin/.env.example) examples.

| Scope | Setting | Value |
| --- | --- | --- |
| Laravel | `APP_ENV`, `APP_DEBUG` | `staging` or `production`, always `false` for debug |
| Laravel | `APP_URL`, `FRONTEND_URL`, `ADMIN_URL` | `SHOP`, `SHOP`, `ADMIN` respectively. The bKash callback is built from `APP_URL`. |
| Laravel | `SANCTUM_STATEFUL_DOMAINS` | Both hosts, comma-separated, without schemes. Include ports if nonstandard. |
| Laravel | `SESSION_DOMAIN`, `SESSION_SECURE_COOKIE`, `SESSION_HTTP_ONLY`, `SESSION_SAME_SITE` | `null`, `true`, `true`, `lax`. Keep the XSRF cookie readable by the browser client. |
| Laravel | `DB_CONNECTION`, `DB_SSLMODE`, `SESSION_DRIVER`, `CACHE_STORE` | `pgsql`, `verify-full` with the database CA installed, `database`, `database`. Configure host, port, database, user, password and a unique cache prefix. |
| Laravel | `STAFF_WRITE_PERMISSIONS`, `BKASH_SANDBOX_ENABLED` | Start with `none` and `false`. Only enable the sandbox on isolated staging. |
| Web build | `NEXT_PUBLIC_API_URL` | `SHOP/api` |
| Web server | `STORE_API_URL` | Reachable Laravel catalog base ending in `/api`. Use `SHOP/api` if accessible from the server or a private catalog upstream. Test SSR from the actual web process. |
| Admin build | `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_STOREFRONT_URL` | `ADMIN/api`, `SHOP`. Verify product image requests to the shop host. |

For merchant testing only, place sandbox values for `BKASH_USERNAME`, `BKASH_PASSWORD`, `BKASH_APP_KEY` and `BKASH_APP_SECRET` in the staging secret store. Set `BKASH_SANDBOX_ENABLED=true` there and refresh Laravel configuration. With the switch off, staging can create test orders that deduct staging stock. Keep these orders and their database separate from production.

## 4. Deploy and verify staging

1. **Infrastructure.** Issue certificates, provision the database, set access controls and configure monitoring. Restore a backup into a disposable database and verify order counts, totals, stock movements and audit history. Rehearse rollback before public traffic.
2. **API.** From `store-api`, install locked dependencies and cache configuration after injecting environment settings. Make `storage/` and `bootstrap/cache/` writable by the runtime. Review migration SQL before applying it once per release. Keep the previous app compatible with the migrated schema. Follow the [Laravel deployment guide](https://laravel.com/docs/13.x/deployment).

   ```sh
   composer install --no-dev --prefer-dist --no-interaction --optimize-autoloader
   composer check-platform-reqs --no-dev
   # On an existing database, check applied migrations first
   php artisan migrate:status
   php artisan migrate --pretend --force
   # After backup and migration review
   php artisan migrate --force
   php artisan optimize
   ```

   Switch the API release, reload PHP-FPM and check `/up`, `/api/catalog/settings` and a known product query. Use the sample catalog only in an empty staging database. Prepare an approved import for production. The dashboard edits existing products and packs but cannot create the initial assortment.

3. **Storefront, then dashboard.** Run the following in each app directory with its own build variables. Keep both servers supervised and bound to loopback. Route traffic only after readiness checks pass.

   ```sh
   npm ci
   npm run build -- --webpack
   # Supervisor command in store-web (3000) or store-admin (3001)
   npm start -- --hostname 127.0.0.1
   ```

4. **Read-only rehearsal.** Provision dedicated staff accounts using the trusted [role command](store-api/OPERATIONS.md). Check sign-in, direct URLs, role revocation and a denied write. Enable individual capabilities through `STAFF_WRITE_PERMISSIONS` only after verification. Rebuild Laravel's config cache and reload the runtime after changes. Use the [dashboard rollout procedure](store-admin/README.md#release-checks).
5. **Acceptance.** Record the tester, release SHA, result and evidence for each row. Use synthetic accounts and orders.

| Owner | Required evidence |
| --- | --- |
| Platform | Valid certificate chain, HTTPS redirects, trusted hosts, CSRF handshake, untrusted origins denied, independent shopper and staff sessions, sign-out isolated, alerts received |
| Storefront | Product listing and detail SSR, images, recent items, BDT bands, registration, cart merge, contact persistence, order history and interrupted checkout recovery |
| Operations | Every overview count matches its filtered list. Verify catalog publication, stale edits, fulfillment and tracking visible to the shopper, finance privacy, revoked access and audit redaction. |
| Finance | First test with simulated responses in CI. Then follow the [merchant sandbox checklist](store-api/OPERATIONS.md#release-checks) on staging. Verify success, failure, cancellation, duplicate callbacks, uncertain results, one full refund and exactly one stock restoration. |

## 5. Production gates and cutover

**Live checkout is blocked in the current code.** [CheckoutQuote](store-api/app/Services/CheckoutQuote.php) rejects production checkout and [BkashGateway](store-api/app/Services/BkashGateway.php) targets the sandbox. The [storefront payment client](store-web/src/lib/bkash.ts) also restricts redirects to sandbox hosts. Review both allowlists against the approved live integration. Disabling the sandbox does not enable live payments. Never use a non-production app environment to bypass this guard.

- [ ] Business owner approves Bangladesh-only BDT prices, regular prices, stock, `STORE_BDT_PRICE_BREAKS`, `STORE_SHIPPING_MINOR`, `STORE_DISCOUNT_BPS` and `STORE_TAX_BPS`. The current sample prices and zero rates are illustrative. Confirm delivery coverage, pending stock holds, cancellations, refund ownership and contact support.
- [ ] Engineering and finance implement and verify the live merchant integration separately, including an explicit checkout switch, payment verification, reconciliation, refund controls and a tested way to stop new sales while resolving existing orders. Obtain merchant approval before live traffic.
- [ ] If an earlier public catalog preview is desired, implement and verify a browsing-only experience that hides purchase actions and explains availability. Until then, keep the release private.
- [ ] After sign-off, lower DNS TTL in advance, take a final backup, freeze conflicting changes and repeat the staging sequence with production configuration. Smoke-test via the production hosts before switching traffic. Enable staff writes by permission, then enable sales last. Assign someone to monitor the first orders through payment and fulfillment.

## 6. Monitor and roll back

Monitor both hostnames, Laravel health and database-backed readiness, latency, 5xx, session and CSRF failures, database capacity, backup freshness, clock drift, stock conflicts and aging payment states. Route `staff.request_failed` warnings to the on-call owner. Agree on alert thresholds before launch. A cross-account data exposure, duplicate charge, unexplained stock discrepancy or failed payment verification warrants an immediate stop to the affected operation.

1. Stop new checkouts through the release switch or edge controls. Keep receipt recovery, provider callbacks and reconciliation reachable. Disable affected staff write capabilities, preserving authorized finance recovery where required.
2. Shift traffic to the last compatible releases and restore their environment configuration. Reload PHP-FPM and restart the Node services. Verify sessions, catalog, orders and admin authorization again.
3. Preserve the database, payment records and audit trail. Avoid automated down migrations or reseeding. Prefer a forward fix for schema incompatibility. Restore to a separate database only under the recovery procedure, reconciling orders and provider activity before switching.
4. Finance reconciles uncertain payments and refunds without replaying submissions. Operations checks stock movements. Reopen writes and checkout only after the incident owner records the resolution and approves the retest.
