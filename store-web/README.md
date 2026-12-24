# Ecomart storefront

Next.js App Router, React, TypeScript and Atomix. Run commands from `store-web/`. Use the Node version in `.nvmrc` and npm 10.9.4, which satisfies Atomix 0.6.9's npm range.

```sh
nvm install
nvm use
npm install --global npm@10.9.4
npm ci
npx playwright install chromium
npm run dev
```

Open [localhost:3000](http://localhost:3000). Set `NEXT_PUBLIC_API_URL=http://localhost:8000/api` in `.env.local` to override the API base with your own trusted backend. The shown URL is the default. Use the same hostname for both local apps. Use HTTPS for deployed environments. Public values are embedded at build time. Never put credentials there.

Start Laravel using the [backend setup](../store-api/README.md) and seed a fresh development catalog. Next.js reads navigation, category tiles, collections, products and recommendations from Laravel on each server render. Search, sorting, price ranges and pagination travel in the collection URL. The optional private `STORE_API_URL` includes `/api` and overrides anonymous server reads only. The sample catalog in `tests/catalog.ts` is used only by the isolated test server.

Login, registration, cart, contact, quoted test checkout, order history and detail use the [Laravel session contract](docs/laravel-api.md). The shared session boundary restores identity and the server cart, including merged guest lines after login or registration. Open tabs recheck identity after sign-in and logout. Checkout reviews Laravel totals, recovers interrupted submissions using session storage and displays the stored receipt. For an eligible pending bKash order the storefront opens hosted sandbox checkout. It reads the authenticated receipt after returning. The Bangladesh storefront uses BDT only. Demo packs have illustrative whole-taka prices. Shipping, order discounts and tax default to zero. Keep real gateway calls disabled locally.

## Customer account

Signed-in customers can edit their name and email at `/profile` and change their password at `/settings`. Both routes use the existing session and return guests to the requested page after login. Changing an email or password requires the current password. Profile changes refresh other open tabs. No new database columns are required.

## Contact form

The footer links to `/contact`. With the local database running, run `php artisan migrate` and `php artisan serve` from `../store-api`. Use `localhost` for both apps so Sanctum can establish a storefront session.

The form posts to `/api/contact` with a CSRF token. An example request is shown below.

```json
{"name":"Sam","email":"sam@example.test","subject":"Tea","message":"Which pack sizes are available?"}
```

Laravel saves the message in `contact_messages` and returns HTTP 201 with `{"data":{"received":true}}`. The form preserves input on errors, including invalid fields (422) and rate limiting (429). Messages stay in the database. Email forwarding and a staff inbox are not configured.

## Checks

- `npm run check` runs route type generation, TypeScript, lint, a webpack production build using the reserved API hostname `api.ecomart.test`, then Chromium tests. Leave ports 3196 and 3197 free for the catalog fixture server and Next.js. Use this command for a fresh checkout.
- `npm test` reruns Playwright against that test build. The suite intercepts API requests, loads local images and writes responsive screenshots and failure traces under `test-results/`. Run `npm test -- --grep "Login"` to narrow the checks.
- `npm run test:integration` builds Next.js with webpack for `http://localhost:18002/api`, starts the storefront on localhost port 3198, and starts Laravel after testing the offline state. Use the backend setup above with a disposable `ecomart_test` database, working PDO PostgreSQL access, installed Composer dependencies and a local application key. The test clears Laravel configuration cache, migrates and seeds the test database, checks catalog search, shared filters, history, live pack pricing and availability, temporarily renames a test product to verify refresh, reads a guest cart, checks registration and session continuity, merges two guest units with two account units, resolves the stock warning, switches accounts across two tabs and submits a contact message. It also places real test orders from mobile and desktop layouts and checks for a single inventory deduction per pack after a lost response. Only the recovery scenario drops a response after Laravel processes the order. Each full run consumes four units from available non-Dates test packs. The separate BDT scenario uses a disposable product and synthetic rates. The [local PHP test router](../store-api/tests/Browser/bkash.php) simulates gateway responses and Playwright intercepts the hosted page. It needs no merchant credentials. Run separately from backend tests.
- `npm run build` followed by `npm start` runs the production server with your configured API. **Rebuild before deployment** because verification builds embed test URLs.
- CI runs the same checks on pushes and pull requests. Browser component coverage includes the real Atomix collection filter, forms, variant/cart action and navigation. The axe checks are scoped to the desktop header.

Read the [frontend audit](docs/frontend-audit.md), [delivery plan](docs/frontend-plan.md) and [Phase 1 verification](docs/phase-1.md).
