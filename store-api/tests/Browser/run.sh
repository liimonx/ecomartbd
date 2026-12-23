#!/usr/bin/env bash
set -euo pipefail

export FRONTEND_URL=http://localhost:13000
export SANCTUM_STATEFUL_DOMAINS=localhost:13000
export APP_URL=http://localhost:18001
export APP_ENV=testing
export STORE_BDT_PRICE_BREAKS=250,500,1000 BKASH_SANDBOX_ENABLED=false
export STORE_SHIPPING_MINOR=0 STORE_TAX_BPS=0 STORE_DISCOUNT_BPS=0
export DB_DATABASE=ecomart_test
export DB_URL=
export SESSION_DRIVER=database
export CACHE_STORE=database
export CACHE_PREFIX="browser_test_$$_"
php artisan config:clear
php artisan migrate
php artisan db:seed --class=CatalogSeeder
php -S localhost:18001 -t public >storage/logs/browser-server.log 2>&1 &
server=$!
trap 'kill "$server" 2>/dev/null || true' EXIT
curl -fs --retry 5 --retry-connrefused --retry-delay 1 "$APP_URL/up" >/dev/null
kill -0 "$server"
node tests/Browser/session.mjs
