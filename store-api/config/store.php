<?php

return [
    'frontend_url' => env('FRONTEND_URL', 'http://localhost:3000'),
    'staff_writes' => array_map('trim', explode(',', (string) env('STAFF_WRITE_PERMISSIONS',
        in_array(env('APP_ENV'), ['local', 'testing'], true) ? 'catalog,inventory,fulfillment,finance' : 'none'))),
    'currency' => 'BDT',
    'price_breaks' => env('STORE_BDT_PRICE_BREAKS', '250,500,1000'),
    'shipping_minor' => (int) env('STORE_SHIPPING_MINOR', 0),
    'tax_bps' => (int) env('STORE_TAX_BPS', 0),
    'discount_bps' => (int) env('STORE_DISCOUNT_BPS', 0),
    'bkash' => [
        'enabled' => env('BKASH_SANDBOX_ENABLED', false),
        'username' => env('BKASH_USERNAME'),
        'password' => env('BKASH_PASSWORD'),
        'app_key' => env('BKASH_APP_KEY'),
        'app_secret' => env('BKASH_APP_SECRET'),
    ],
];
