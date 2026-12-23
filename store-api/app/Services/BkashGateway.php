<?php

namespace App\Services;

use App\Models\BkashPayment;
use App\Models\Order;
use App\Support\Money;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;

class BkashGateway
{
    private const BASE = 'https://tokenized.sandbox.bka.sh/v1.2.0-beta/tokenized/checkout/';

    public static function configured(): bool
    {
        if (! config('store.bkash.enabled') || config('store.currency') !== 'BDT'
            || app()->isProduction() || ! str_starts_with(config('app.url'), 'https://')) {
            return false;
        }
        foreach (['username', 'password', 'app_key', 'app_secret'] as $key) {
            if (blank(config('store.bkash.'.$key))) {
                return false;
            }
        }

        return true;
    }

    public static function ensureConfigured(): void
    {
        abort_unless(self::configured(), 503, 'bKash sandbox is unavailable.');
    }

    public function create(Order $order, BkashPayment $payment): array
    {
        $result = $this->call('create', [
            'mode' => '0011', 'payerReference' => (string) $order->user_id,
            'callbackURL' => rtrim(config('app.url'), '/').'/api/payments/bkash/'.$payment->reference,
            'amount' => Money::decimal($order->total_minor), 'currency' => 'BDT',
            'intent' => 'sale', 'merchantInvoiceNumber' => $payment->reference,
        ]);
        $url = $result['bkashURL'] ?? '';
        abort_unless(is_string($url) && filter_var($url, FILTER_VALIDATE_URL)
            && parse_url($url, PHP_URL_SCHEME) === 'https'
            && ! parse_url($url, PHP_URL_USER) && ! str_contains($url, '\\')
            && in_array(parse_url($url, PHP_URL_HOST), ['sandbox.payment.bkash.com', 'payment.sandbox.bka.sh'], true)
            && in_array(parse_url($url, PHP_URL_PORT), [null, 443], true)
            && is_string($result['paymentID'] ?? null) && filled($result['paymentID']),
            502, 'Invalid bKash checkout response.');

        return $result;
    }

    public function payment(Order $order, BkashPayment $payment, bool $execute): ?string
    {
        $result = $this->call($execute ? 'execute' : 'payment/status', ['paymentID' => $payment->payment_id]);
        if (($result['transactionStatus'] ?? null) === 'Initiated') {
            return null;
        }

        $this->verifyTotal($order, $result);
        abort_unless(($result['paymentID'] ?? null) === $payment->payment_id
            && ($result['merchantInvoiceNumber'] ?? $result['merchantInvoice'] ?? null) === $payment->reference
            && is_string($result['trxID'] ?? null) && filled($result['trxID']),
            502, 'Payment reference mismatch.');

        return $result['trxID'];
    }

    public function refund(Order $order, BkashPayment $payment, bool $submit): string
    {
        $payload = ['paymentID' => $payment->payment_id, 'trxID' => $payment->transaction_id];
        if ($submit) {
            $payload += ['amount' => Money::decimal($order->total_minor), 'sku' => $payment->reference, 'reason' => 'Order cancelled'];
        }

        $result = $this->call('payment/refund', $payload);
        $this->verifyTotal($order, $result);
        abort_unless(($result['originalTrxID'] ?? null) === $payment->transaction_id
            && is_string($result['refundTrxID'] ?? null) && filled($result['refundTrxID']),
            502, 'Refund reference mismatch.');

        return $result['refundTrxID'];
    }

    private function verifyTotal(Order $order, array $result): void
    {
        $amount = (string) ($result['amount'] ?? '');
        abort_unless(($result['transactionStatus'] ?? null) === 'Completed'
            && ($result['currency'] ?? null) === 'BDT' && $order->currency === 'BDT'
            && preg_match('/^([0-9]{1,17})(?:\.([0-9]{1,2}))?$/D', $amount, $parts)
            && (int) $parts[1] * 100 + (int) str_pad($parts[2] ?? '', 2, '0') === $order->total_minor,
            502, 'Unverified bKash transaction.');
    }

    private function call(string $path, array $body): array
    {
        self::ensureConfigured();
        $config = config('store.bkash');
        $token = $this->post('token/grant', [
            'username' => $config['username'], 'password' => $config['password'],
        ], ['app_key' => $config['app_key'], 'app_secret' => $config['app_secret']]);
        abort_unless(is_string($token['id_token'] ?? null) && filled($token['id_token']), 502, 'bKash authentication failed.');

        return $this->post($path, ['Authorization' => $token['id_token'], 'X-App-Key' => $config['app_key']], $body);
    }

    private function post(string $path, array $headers, array $body): array
    {
        try {
            $response = Http::acceptJson()->withoutRedirecting()->timeout(30)->connectTimeout(5)
                ->withHeaders($headers)->post(self::BASE.$path, $body);
        } catch (ConnectionException) {
            abort(502, 'bKash could not be reached. Reconcile the transaction before retrying.');
        }

        $result = $response->json();
        abort_unless($response->successful() && is_array($result) && ! isset($result['errorCode'])
            && ($result['statusCode'] ?? '0000') === '0000', 502, 'bKash could not confirm the request.');

        return $result;
    }
}
