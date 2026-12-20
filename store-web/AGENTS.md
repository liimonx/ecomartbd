# Ecomart development guide

Build a full-featured e-commerce platform. Customers should be able to discover products, choose an available variant, manage a cart, check out and track their orders. Store operators need tools to manage the catalog, inventory and fulfillment.

This guide lives in `store-web/`. Frontend paths are relative to that directory. The planned Laravel service is its sibling `../store-api/`.

## Architecture and priorities

**Current state.** Next.js renders the storefront and account screens. Product and collection pages read local fixtures. Authentication forms, the cart store and checkout already call an API. The cart page and both order pages are placeholders. `../store-api/` is empty, so these flows cannot be verified end to end from this checkout alone.

**Target architecture.** Next.js owns routing, rendering and interaction. Atomix provides the UI. Laravel owns the JSON API, authentication, authorization, persistence and commerce rules. The browser can preview totals, but only Laravel can accept an order or commit stock changes.

Work in this order unless the task sets a different priority.

1. Establish the Laravel app, database migrations, seed data, session authentication and catalog contract. Replace fixtures with live collection, product, search and filtering results.
2. Complete the cart, checkout, order history and order detail flows. Resolve guest checkout and cart merging before implementing sign-in transitions.
3. Complete shipping, tax, discounts, payment processing, refunds, fulfillment and staff workflows. Agree on currency, providers and business rules before integrating them. Record the selected PHP, Laravel and database versions when the backend is initialized.

## Agent responsibilities

| Role | Responsibilities and handoff |
| --- | --- |
| Frontend | Build App Router pages and reusable Atomix components. Document data needs, accessibility and interaction states. |
| Backend | Define routes, validation, policies, migrations, transactions and API Resources. Supply example responses and feature tests. |
| Integration | Reconcile request and response examples with TypeScript types, session handling and cart state. Verify the browser against Laravel. |
| QA and review | Exercise customer and staff permissions, failure paths, mobile layouts and keyboard navigation. Report reproducible failures and unverified criteria. |

One contributor can cover multiple roles. Agree on the contract before changing either side of an integration.

## Frontend standards

Use npm and the committed lockfile. The declared stack is Next.js 16.5.3, React and React DOM 19.3.1, strict TypeScript 5, Atomix `^0.6.9`, Phosphor React icons, Axios, Zustand and ESLint 10 with Next.js Core Web Vitals and TypeScript rules. Use `@/` for imports from `src/`. Check `package.json` and `package-lock.json` when versions change.

### Routing and rendering

- Keep routes in `src/app/`. Route groups organize layouts without adding URL segments. Keep shared navigation and footer in group layouts and global metadata and styles in `src/app/layout.tsx`.
- `(storefront)` serves `/`, `/collections/[slug]`, `/products/[slug]`, `/cart` and `/checkout`. `(account)` serves `/login`, `/register`, `/orders` and `/orders/[id]`. Group membership grants no access rights.
- Default to Server Components. Await promised `params` and `searchParams` in server pages. Follow the product page for slug lookup and `notFound()`. Update the synchronous order detail placeholder when implementing it. Distinguish missing records from upstream failures.
- Fetch public catalog data on the server. Choose explicit freshness rules for cached listings and invalidate them on catalog changes. Keep user-specific responses out of shared caches. Use request-scoped credentials for private server reads or the browser session client. Recheck price and availability at checkout.
- Keep filters and pagination in the URL. Use `next/link` for links and `next/navigation` for programmatic navigation. Add route metadata, loading, empty, error and recovery states as appropriate.
- Use `next/image` with meaningful alt text, dimensions or a sized fill container, and responsive sizes. `next.config.ts` currently permits any HTTPS image host. Restrict remote patterns to approved media sources before launch.

### Atomix and client state

- Import `@shohojdhara/atomix/css` once in the root layout before `./globals.css`. Prefer Atomix tokens, utilities and component variants. Check installed exports and prop types before introducing custom controls.
- Import components such as `Button`, `Card` and `Grid` from `@shohojdhara/atomix` and form controls such as `FormGroup` and `Input` from `@shohojdhara/atomix/forms`. See `src/components/storefront/ProductCard.tsx` and `src/components/account/LoginForm.tsx` for composition examples.
- Place `"use client"` at the smallest boundary requiring hooks, browser APIs, event handlers or interactive library components. Pass serializable props. Provide visible labels, focus feedback, keyboard controls and accessible error messages.
- Use `src/lib/types.ts` for shared payloads and `src/store/cartStore.ts` for the persisted Zustand cart. Reconcile it with the server on session changes. Prevent stale items from appearing across accounts. Handle pending and failed mutations without losing the last confirmed state.

## API contract and Laravel implementation

`src/lib/api.ts` configures Axios with JSON acceptance, credentials and XSRF support. Set `NEXT_PUBLIC_API_URL` in `.env.local` to the public API base including `/api` (default `http://localhost:8000/api`). Keep secrets out of public variables and version control.

The following paths are relative to that base. **Client** means existing frontend calls. **Proposed** means routes to confirm before implementation. No Laravel routes are present yet.

| Status | Method and path | Contract |
| --- | --- | --- |
| Client | `POST /register`, `POST /login` | Email and password, plus name and password confirmation for registration. Redirect only on success. |
| Client | `GET /cart`, `POST /cart/items` | Add with `product_id`, nullable `variant_id` and positive integer `quantity`. Return the current cart. |
| Client | `PATCH /cart/items/{id}`, `DELETE /cart/items/{id}` | Update quantity or remove by cart item ID. Return the updated cart for both. |
| Client | `POST /orders` | Checkout sends `name`, `email` and `address`. Resolve items from the session cart. Clear local state only after confirmation. |
| Proposed | `GET /products`, `GET /products/{slug}`, `GET /collections/{slug}` | Document filters, sort order, pagination, images, variant prices and availability. |
| Proposed | `GET /orders`, `GET /orders/{id}`, `POST /logout` | Scope order reads to the authenticated customer and invalidate the session on logout. |

- Use [Laravel Sanctum](https://laravel.com/docs/13.x/sanctum) for the planned first-party SPA session flow. Configure stateful domains with development ports, credentialed CORS for trusted origins and appropriate cookie settings. Verify that `fetchCsrf()` reaches `GET /sanctum/csrf-cookie` on the backend origin outside `/api` before protected writes. Test the deployed hostname because the helper currently removes the first `/api` substring.
- Group API routes by resource. Keep controllers thin, validate with Form Requests, enforce ownership and staff permissions with policies, and place checkout operations in a service or action. Rate-limit sensitive operations.
- Serialize with [API Resources](https://laravel.com/docs/13.x/eloquent-resources). Preserve the JSON `data` envelope, including `data.items` for all cart responses. Use decimal strings for prices and totals as defined in TypeScript. Document pagination metadata and map validation errors (422), expired sessions (401 or 419), forbidden actions (403), missing resources (404) and stock conflicts (409) to usable UI states.
- Use exact monetary arithmetic. Validate variant membership, recompute totals and guard stock updates against concurrent purchases inside a database transaction. Snapshot order lines and prices. Make retries idempotent so repeat submissions cannot duplicate orders or charges. Verify payment callbacks and test replay handling before enabling payments.

## Workflow and acceptance

1. Inspect the working tree and affected routes. Preserve unrelated edits. Define the customer outcome, API examples and failure cases. Keep changes focused and update types, tests and documentation together.
2. In `store-web/`, use Node.js >=20.9.0 and run `npm ci` for a clean install, then `npm run dev`. Check the affected routes at `http://localhost:3000`. Run `npm run lint`, `npx tsc --noEmit` and `npm run build` for frontend changes. Use `npm start` after building for a production smoke test. There is no frontend test script yet.
3. Once Laravel exists, document its setup in `store-api/`. Use a dedicated test database, inspect routes with `php artisan route:list` and run `php artisan test` there. Cover validation, authorization, resource shapes, stock races and duplicate submissions.
4. Verify the relevant scenarios below. Report commands, outcomes, configuration or migration changes and outstanding blockers. Distinguish fixture-only checks from live API results.

### Release criteria

- Customers can find products, share filtered URLs, select valid variants and recover from missing or out-of-stock products.
- Cart quantities and totals agree with Laravel after edits and reloads. Failed checkout preserves the cart. A successful retry creates exactly one order with the correct stock adjustment.
- Failed authentication keeps the form visible. Customers can view only their own orders, including through direct API calls. Only authorized staff can change inventory or fulfillment status.
- Payment, refund and fulfillment states reconcile with order history. Duplicate callbacks have no additional effect.
- Core journeys work on mobile and desktop with keyboard navigation, visible focus, accessible validation and no hydration errors. Relevant automated checks pass and live integration results are recorded.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
