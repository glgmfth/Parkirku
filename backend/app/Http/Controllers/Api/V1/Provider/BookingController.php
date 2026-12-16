<?php

namespace App\Http\Controllers\Api\V1\Provider;

use App\Http\Controllers\Controller;
use App\Http\Resources\BookingResource;
use App\Models\Booking;
use App\Models\Provider;
use App\Services\AuditLogger;
use App\Services\BookingService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class BookingController extends Controller
{
    public function __construct(
        private readonly BookingService $bookings,
        private readonly AuditLogger $audit,
    ) {}

    public function index(Request $request): AnonymousResourceCollection
    {
        $provider = $this->provider($request);
        $filters = $request->validate([
            'status' => ['nullable', Rule::in([
                'pending_payment', 'confirmed', 'active', 'completed', 'cancelled', 'expired', 'refunded',
            ])],
            'location_id' => ['nullable', 'integer'],
            'date' => ['nullable', 'date_format:Y-m-d'],
            'q' => ['nullable', 'string', 'max:50'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:50'],
        ]);

        $locationIds = $provider->locations()->pluck('id');

        if (! empty($filters['location_id'])) {
            abort_unless($locationIds->contains((int) $filters['location_id']), 403, 'Lokasi bukan milik usaha Anda.');
        }

        $query = Booking::query()
            ->whereIn('parking_location_id', $locationIds)
            ->with(['user', 'vehicle.vehicleType', 'vehicleType', 'location', 'latestPayment', 'review'])
            ->latest('start_time');

        if (! empty($filters['status'])) {
            $query->where('status', $filters['status']);
        }

        if (! empty($filters['location_id'])) {
            $query->where('parking_location_id', $filters['location_id']);
        }

        if (! empty($filters['date'])) {
            $query->whereDate('start_time', $filters['date']);
        }

        if (! empty($filters['q'])) {
            $search = $filters['q'];
            $query->where(function ($builder) use ($search) {
                $builder->where('booking_code', 'like', "%{$search}%")
                    ->orWhereHas('vehicle', fn ($vehicle) => $vehicle->where('plate_number', 'like', "%{$search}%"))
                    ->orWhereHas('user', fn ($user) => $user->where('name', 'like', "%{$search}%"));
            });
        }

        return BookingResource::collection(
            $query->paginate($filters['per_page'] ?? 15)->withQueryString()
        );
    }

    public function show(Request $request, Booking $booking): BookingResource
    {
        $this->authorizeBooking($request, $booking);

        return new BookingResource($booking->load([
            'user', 'vehicle.vehicleType', 'vehicleType', 'location', 'payments', 'latestPayment',
            'extensions.payment', 'review',
        ]));
    }

    public function validateQr(Request $request): JsonResponse
    {
        $provider = $this->provider($request);
        $data = $request->validate([
            'qr_token' => ['required_without:booking_code', 'nullable', 'string', 'max:64'],
            'booking_code' => ['required_without:qr_token', 'nullable', 'string', 'max:20'],
        ]);

        $booking = Booking::query()
            ->whereIn('parking_location_id', $provider->locations()->select('id'))
            ->when(! empty($data['qr_token']), fn ($query) => $query->where('qr_token', $data['qr_token']))
            ->when(empty($data['qr_token']), fn ($query) => $query->where('booking_code', $data['booking_code']))
            ->with(['user', 'vehicle', 'location', 'latestPayment'])
            ->first();

        if (! $booking) {
            throw ValidationException::withMessages(['qr_token' => ['QR / kode booking tidak ditemukan pada lokasi Anda.']]);
        }

        return response()->json([
            'message' => 'Reservasi ditemukan.',
            'data' => (new BookingResource($booking))->resolve(),
            'actions' => [
                'can_check_in' => $booking->status === Booking::STATUS_CONFIRMED
                    && now()->between($booking->start_time->copy()->subHour(), $booking->end_time),
                'can_check_out' => $booking->status === Booking::STATUS_ACTIVE,
            ],
        ]);
    }

    public function checkIn(Request $request, Booking $booking): JsonResponse
    {
        $this->authorizeBooking($request, $booking);
        $booking = $this->bookings->checkIn($booking, $request->user());
        $this->audit->log('booking.checked_in', $booking);

        return response()->json([
            'message' => 'Check-in berhasil. Waktu parkir mulai berjalan.',
            'data' => (new BookingResource($booking->load(['user', 'vehicle', 'location', 'latestPayment'])))->resolve(),
        ]);
    }

    public function checkOut(Request $request, Booking $booking): JsonResponse
    {
        $this->authorizeBooking($request, $booking);
        $booking = $this->bookings->checkOut($booking, $request->user());
        $this->audit->log('booking.checked_out', $booking);

        return response()->json([
            'message' => 'Check-out berhasil. Reservasi selesai.',
            'data' => (new BookingResource($booking->load(['user', 'vehicle', 'location', 'latestPayment'])))->resolve(),
        ]);
    }

    private function provider(Request $request): Provider
    {
        $provider = $request->user()->provider()->first();
        abort_unless($provider, 404, 'Profil usaha belum tersedia.');

        return $provider;
    }

    private function authorizeBooking(Request $request, Booking $booking): void
    {
        $provider = $this->provider($request);
        $booking->loadMissing('location');
        abort_unless($booking->location?->provider_id === $provider->id, 403, 'Anda tidak berhak mengakses reservasi ini.');
    }
}
