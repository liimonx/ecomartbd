<?php

// Local Playwright router only. Never load this file from the application.
use Illuminate\Http\Client\Request as GatewayRequest;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;

if (PHP_SAPI !== 'cli-server' || getenv('DB_DATABASE') !== 'ecomart_test' || getenv('APP_ENV') !== 'local') {
    exit(1);
}

require __DIR__.'/../../vendor/autoload.php';
$app = require __DIR__.'/../../bootstrap/app.php';
$app->booted(function () use ($app) {
    abort_unless($app['db']->connection()->getDatabaseName() === 'ecomart_test', 500);
    Http::preventStrayRequests();
    Http::fake(['https://tokenized.sandbox.bka.sh/*' => function (GatewayRequest $request) {
        $operation = basename($request->url());
        if ($operation === 'grant') {
            return Http::response(['id_token' => 'fixture']);
        }
        if ($operation === 'create') {
            $reference = $request['merchantInvoiceNumber'];
            abort_unless($request['amount'] === '522.50' && $request['currency'] === 'BDT'
                && $request['callbackURL'] === 'https://api.example.test/api/payments/bkash/'.$reference, 500);

            return Http::response([
                'paymentID' => 'fixture-'.$reference,
                'bkashURL' => 'https://sandbox.payment.bkash.com/checkout/'.$reference,
            ]);
        }
        $reference = substr($request['paymentID'], strlen('fixture-'));
        $result = ['amount' => '522.50', 'currency' => 'BDT', 'transactionStatus' => 'Completed'];
        if ($operation === 'refund') {
            abort_unless($request['trxID'] === 'trx-'.$reference, 500);
            $key = 'simulated-refund-'.$reference;
            if (isset($request['amount'])) {
                abort_unless($request['amount'] === '522.50', 500);
                if (getenv('SIMULATE_REFUND_TIMEOUT') === '1') {
                    // The provider accepted a single full refund but lost its response.
                    cache()->add($key, 0, 600);
                    cache()->increment($key);

                    return Http::response([], 504);
                }
            } else {
                abort_unless(getenv('SIMULATE_REFUND_TIMEOUT') === '1' && cache()->get($key) === 1, 500);
            }

            return Http::response([...$result, 'originalTrxID' => $request['trxID'], 'refundTrxID' => 'refund-'.$reference]);
        }
        abort_unless(in_array($operation, ['execute', 'status'], true), 500);

        return Http::response([...$result, 'paymentID' => $request['paymentID'],
            'merchantInvoiceNumber' => $reference, 'trxID' => 'trx-'.$reference]);
    }]);
});
$app->handleRequest(Request::capture());
