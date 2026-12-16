<?php

namespace App\Http\Controllers\Api\V1\User;

use App\Http\Controllers\Controller;
use App\Http\Resources\PaymentResource;
use App\Models\Payment;
use App\Services\PaymentService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class PaymentController extends Controller
{
    public function __construct(private readonly PaymentService $payments) {}

    public function index(Request $request): AnonymousResourceCollection
    {
        $filters = $request->validate([
            'status' => ['nullable', Rule::in(['pending', 'paid', 'failed', 'expired', 'refunded'])],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:50'],
        ]);

        $query = Payment::query()
            ->whereHas('booking', fn ($builder) => $builder->where('user_id', $request->user()->id))
            ->with(['booking.location'])
            ->latest();

        if (! empty($filters['status'])) {
            $query->where('status', $filters['status']);
        }

        return PaymentResource::collection(
            $query->paginate($filters['per_page'] ?? 10)->withQueryString()
        );
    }

    public function show(Request $request, Payment $payment): PaymentResource
    {
        $this->authorizeOwner($request, $payment);

        return new PaymentResource($payment->load('booking.location'));
    }

    public function mockPay(Request $request, Payment $payment): JsonResponse
    {
        $this->authorizeOwner($request, $payment);

        if ($payment->gateway !== 'mock') {
            return response()->json([
                'message' => 'Pembayaran ini menggunakan gateway eksternal dan tidak dapat disimulasikan.',
            ], 422);
        }

        if ($payment->status === Payment::STATUS_PAID) {
            return response()->json([
                'message' => 'Pembayaran sudah lunas.',
                'data' => (new PaymentResource($payment->load('booking.location')))->resolve(),
            ]);
        }

        if ($payment->status !== Payment::STATUS_PENDING) {
            throw ValidationException::withMessages([
                'payment' => ['Pembayaran ini tidak berada pada status menunggu.'],
            ]);
        }

        if ($payment->expires_at && $payment->expires_at->isPast()) {
            throw ValidationException::withMessages([
                'payment' => ['Batas waktu pembayaran sudah lewat.'],
            ]);
        }

        $payment = $this->payments->markPaid($payment, [
            'driver' => 'mock',
            'simulated_by' => $request->user()->id,
            'simulated_at' => now()->toIso8601String(),
        ], 'mock');

        return response()->json([
            'message' => 'Pembayaran simulasi berhasil. Reservasi telah dikonfirmasi.',
            'data' => (new PaymentResource($payment->load('booking.location')))->resolve(),
        ]);
    }

    private function authorizeOwner(Request $request, Payment $payment): void
    {
        $payment->loadMissing('booking');
        abort_unless($payment->booking?->user_id === $request->user()->id, 403, 'Anda tidak berhak mengakses pembayaran ini.');
    }
}
