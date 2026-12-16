<?php

namespace App\Http\Controllers\Api\V1\User;

use App\Http\Controllers\Controller;
use App\Http\Requests\Booking\ExtendBookingRequest;
use App\Http\Requests\Booking\StoreBookingRequest;
use App\Http\Resources\BookingResource;
use App\Http\Resources\PaymentResource;
use App\Models\Booking;
use App\Services\AuditLogger;
use App\Services\BookingService;
use App\Services\PaymentService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class BookingController extends Controller
{
    public function __construct(
        private readonly BookingService $bookings,
        private readonly PaymentService $payments,
        private readonly AuditLogger $audit,
    ) {}

    public function index(Request $request): AnonymousResourceCollection
    {
        $filters = $request->validate([
            'status' => ['nullable', Rule::in([
                'pending_payment', 'confirmed', 'active', 'completed', 'cancelled', 'expired', 'refunded',
            ])],
            'q' => ['nullable', 'string', 'max:50'],
            'upcoming' => ['nullable', 'boolean'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:50'],
        ]);

        $query = Booking::query()
            ->where('user_id', $request->user()->id)
            ->with(['location.provider', 'vehicle.vehicleType', 'vehicleType', 'latestPayment', 'review'])
            ->latest('start_time');

        if (! empty($filters['status'])) {
            $query->where('status', $filters['status']);
        }

        if (! empty($filters['q'])) {
            $query->where('booking_code', 'like', '%'.$filters['q'].'%');
        }

        if (! empty($filters['upcoming'])) {
            $query->where('start_time', '>=', now())->whereIn('status', ['pending_payment', 'confirmed']);
        }

        return BookingResource::collection(
            $query->paginate($filters['per_page'] ?? 10)->withQueryString()
        );
    }

    public function store(StoreBookingRequest $request): JsonResponse
    {
        $booking = $this->bookings->create($request->user(), $request->validated());

        $this->audit->log('booking.created', $booking, [], $booking->only([
            'booking_code', 'parking_location_id', 'vehicle_id', 'total_price',
        ]));

        return response()->json([
            'message' => 'Reservasi berhasil dibuat. Selesaikan pembayaran sebelum batas waktu.',
            'data' => (new BookingResource($booking->load([
                'location.provider', 'vehicle.vehicleType', 'vehicleType', 'latestPayment',
            ])))->resolve(),
        ], 201);
    }

    public function show(Request $request, Booking $booking): BookingResource
    {
        abort_unless($booking->user_id === $request->user()->id, 403, 'Anda tidak berhak mengakses reservasi ini.');

        $booking->load([
            'location.provider', 'vehicle.vehicleType', 'vehicleType', 'payments', 'latestPayment',
            'extensions.payment', 'review',
        ]);

        return new BookingResource($booking);
    }

    public function cancel(Request $request, Booking $booking): JsonResponse
    {
        abort_unless($booking->user_id === $request->user()->id, 403, 'Anda tidak berhak membatalkan reservasi ini.');

        $data = $request->validate([
            'reason' => ['nullable', 'string', 'max:255'],
        ]);

        $booking = $this->bookings->cancel($booking, $request->user(), $data['reason'] ?? null);
        $this->audit->log('booking.cancelled', $booking, [], ['reason' => $booking->cancel_reason]);

        $refund = $booking->payments()
            ->paid()
            ->with(['refunds' => fn ($query) => $query->latest()])
            ->latest('paid_at')
            ->first()
            ?->refunds
            ->first();

        return response()->json([
            'message' => $refund
                ? 'Reservasi dibatalkan. Permintaan refund akan ditinjau admin.'
                : 'Reservasi berhasil dibatalkan.',
            'data' => (new BookingResource($booking->load([
                'location.provider', 'vehicle.vehicleType', 'vehicleType', 'payments', 'review',
            ])))->resolve(),
            'refund' => $refund ? [
                'id' => $refund->id,
                'amount' => $refund->amount,
                'status' => $refund->status,
            ] : null,
        ]);
    }

    public function extend(ExtendBookingRequest $request, Booking $booking): JsonResponse
    {
        abort_unless($booking->user_id === $request->user()->id, 403, 'Anda tidak berhak memperpanjang reservasi ini.');

        $extension = $this->bookings->extend(
            $booking,
            $request->user(),
            (int) $request->validated()['duration_minutes']
        );

        $payment = $extension->amount > 0
            ? $this->payments->createForExtension($extension, 'qris')
            : null;

        $this->audit->log('booking.extended', $booking, [], [
            'extension_id' => $extension->id,
            'duration_minutes' => $extension->duration_minutes,
            'amount' => $extension->amount,
        ]);

        return response()->json([
            'message' => $extension->amount > 0
                ? 'Perpanjangan dibuat. Selesaikan pembayaran untuk mengaktifkannya.'
                : 'Perpanjangan berhasil diaktifkan.',
            'data' => [
                'extension' => [
                    'id' => $extension->id,
                    'booking_id' => $extension->booking_id,
                    'previous_end_time' => $extension->previous_end_time->toIso8601String(),
                    'new_end_time' => $extension->new_end_time->toIso8601String(),
                    'duration_minutes' => $extension->duration_minutes,
                    'amount' => $extension->amount,
                    'status' => $extension->status,
                ],
                'payment' => $payment ? (new PaymentResource($payment->load('booking')))->resolve() : null,
            ],
        ], 201);
    }

    public function pay(Request $request, Booking $booking): JsonResponse
    {
        abort_unless($booking->user_id === $request->user()->id, 403, 'Anda tidak berhak membayar reservasi ini.');

        $data = $request->validate([
            'payment_method' => ['nullable', 'string', 'max:40'],
        ]);

        $payment = $this->payments->createForBooking($booking, $data['payment_method'] ?? 'qris');

        return response()->json([
            'message' => 'Instruksi pembayaran dibuat.',
            'data' => (new PaymentResource($payment->load('booking')))->resolve(),
        ], 201);
    }

    public function payExtension(Request $request, Booking $booking, int $extension): JsonResponse
    {
        abort_unless($booking->user_id === $request->user()->id, 403, 'Anda tidak berhak membayar perpanjangan ini.');

        $record = $booking->extensions()->findOrFail($extension);

        if ($record->payment_id) {
            $existing = $record->payment;

            return response()->json([
                'message' => 'Instruksi pembayaran sudah tersedia.',
                'data' => (new PaymentResource($existing->load('booking')))->resolve(),
            ]);
        }

        if ($record->amount <= 0) {
            throw ValidationException::withMessages(['extension' => ['Perpanjangan ini tidak memerlukan pembayaran.']]);
        }

        $payment = $this->payments->createForExtension($record, 'qris');

        return response()->json([
            'message' => 'Instruksi pembayaran perpanjangan dibuat.',
            'data' => (new PaymentResource($payment->load('booking')))->resolve(),
        ], 201);
    }
}
