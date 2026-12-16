<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Payment;
use App\Models\PaymentWebhook;
use App\Services\PaymentService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Throwable;

class PaymentWebhookController extends Controller
{
    public function __construct(private readonly PaymentService $payments) {}

    public function midtrans(Request $request): JsonResponse
    {
        $payload = $request->all();

        $required = ['order_id', 'status_code', 'gross_amount', 'transaction_status', 'signature_key'];
        foreach ($required as $field) {
            if (empty($payload[$field])) {
                return response()->json(['message' => "Field {$field} wajib dikirim."], 422);
            }
        }

        $serverKey = (string) config('payment.midtrans.server_key');

        if ($serverKey === '') {
            return response()->json(['message' => 'Server key Midtrans belum dikonfigurasi.'], 503);
        }

        $expected = hash(
            'sha512',
            $payload['order_id'].$payload['status_code'].$payload['gross_amount'].$serverKey
        );

        if (! hash_equals($expected, (string) $payload['signature_key'])) {
            return response()->json(['message' => 'Signature webhook tidak valid.'], 403);
        }

        $eventId = ($payload['transaction_id'] ?? $payload['order_id']).':'.$payload['transaction_status'];
        $eventType = $payload['transaction_status'];

        return $this->handle('midtrans', $eventId, $eventType, $payload, true, function () use ($payload) {
            $payment = Payment::query()
                ->where('transaction_code', $payload['order_id'])
                ->first();

            if (! $payment) {
                return ['error' => 'Transaksi tidak ditemukan.', 'status' => 404];
            }

            if ((int) round((float) $payload['gross_amount']) !== (int) $payment->amount) {
                return ['error' => 'Nominal pembayaran tidak sesuai.', 'status' => 422];
            }

            $status = $payload['transaction_status'];
            $fraud = $payload['fraud_status'] ?? null;

            if (in_array($status, ['settlement', 'capture'], true) && (! $fraud || $fraud === 'accept')) {
                if (! empty($payload['transaction_id']) && ! $payment->gateway_reference) {
                    $payment->forceFill(['gateway_reference' => $payload['transaction_id']])->save();
                }

                $this->payments->markPaid($payment, $payload, 'midtrans');

                return ['status' => 200, 'message' => 'Pembayaran dikonfirmasi.'];
            }

            if ($status === 'expire') {
                $this->payments->markExpired($payment);

                return ['status' => 200, 'message' => 'Pembayaran kedaluwarsa.'];
            }

            if (in_array($status, ['deny', 'cancel', 'failure'], true)) {
                $this->payments->markFailed($payment, $payload);

                return ['status' => 200, 'message' => 'Pembayaran gagal dicatat.'];
            }

            return ['status' => 200, 'message' => 'Status pembayaran diterima tanpa perubahan.'];
        });
    }

    public function mock(Request $request): JsonResponse
    {
        if (app()->environment('production')) {
            return response()->json(['message' => 'Endpoint webhook mock tidak tersedia di produksi.'], 404);
        }

        $data = $request->validate([
            'transaction_code' => ['required', 'string', 'max:32'],
            'status' => ['required', 'in:paid,expired,failed'],
            'event_id' => ['nullable', 'string', 'max:100'],
            'secret' => ['nullable', 'string', 'max:255'],
        ]);

        $configuredSecret = (string) config('payment.mock.webhook_secret');
        $providedSecret = $request->header('X-Mock-Signature') ?: ($data['secret'] ?? '');

        if ($configuredSecret !== '') {
            $expected = hash_hmac('sha256', $data['transaction_code'].'|'.$data['status'], $configuredSecret);

            if ($providedSecret !== '' && ! hash_equals($expected, (string) $providedSecret)) {
                return response()->json(['message' => 'Signature webhook mock tidak valid.'], 403);
            }

            if ($providedSecret === '' && ! app()->environment(['local', 'testing'])) {
                return response()->json(['message' => 'Signature webhook mock wajib dikirim.'], 403);
            }
        }

        $eventId = $data['event_id'] ?? 'mock-'.$data['transaction_code'].'-'.$data['status'];

        return $this->handle('mock', $eventId, $data['status'], $data, true, function () use ($data) {
            $payment = Payment::query()->where('transaction_code', $data['transaction_code'])->first();

            if (! $payment) {
                return ['error' => 'Transaksi tidak ditemukan.', 'status' => 404];
            }

            if ($data['status'] === 'paid') {
                $this->payments->markPaid($payment, $data, 'mock');

                return ['status' => 200, 'message' => 'Pembayaran mock dikonfirmasi.'];
            }

            if ($data['status'] === 'expired') {
                $this->payments->markExpired($payment);

                return ['status' => 200, 'message' => 'Pembayaran mock kedaluwarsa.'];
            }

            $this->payments->markFailed($payment, $data);

            return ['status' => 200, 'message' => 'Pembayaran mock gagal dicatat.'];
        });
    }

    private function handle(
        string $gateway,
        string $eventId,
        ?string $eventType,
        array $payload,
        bool $signatureValid,
        callable $processor
    ): JsonResponse {
        $webhook = PaymentWebhook::firstOrCreate(
            ['gateway' => $gateway, 'event_id' => $eventId],
            [
                'event_type' => $eventType,
                'payload' => $payload,
                'signature_valid' => $signatureValid,
            ]
        );

        if ($webhook->processed_at) {
            return response()->json([
                'message' => 'Webhook sudah pernah diproses.',
                'duplicate' => true,
            ]);
        }

        try {
            $result = DB::transaction(function () use ($processor, $webhook) {
                $result = $processor();

                if (! isset($result['error'])) {
                    $webhook->forceFill(['processed_at' => now(), 'processing_error' => null])->save();
                }

                return $result;
            });
        } catch (Throwable $exception) {
            report($exception);

            $webhook->forceFill([
                'processing_error' => mb_substr($exception->getMessage(), 0, 1000),
            ])->save();

            return response()->json(['message' => 'Webhook gagal diproses.'], 500);
        }

        if (isset($result['error'])) {
            $webhook->forceFill(['processing_error' => $result['error']])->save();

            return response()->json(['message' => $result['error']], $result['status'] ?? 422);
        }

        return response()->json([
            'message' => $result['message'] ?? 'Webhook diproses.',
            'duplicate' => false,
        ], $result['status'] ?? 200);
    }
}
