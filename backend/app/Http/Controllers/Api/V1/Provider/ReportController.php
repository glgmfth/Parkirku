<?php

namespace App\Http\Controllers\Api\V1\Provider;

use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\Commission;
use App\Models\ParkingRate;
use App\Models\Payment;
use App\Models\Provider;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ReportController extends Controller
{
    public function summary(Request $request): JsonResponse
    {
        $provider = $this->provider($request);
        $locationIds = $provider->locations()->pluck('id');

        $paid = Payment::query()
            ->paid()
            ->whereHas('booking', fn ($builder) => $builder->whereIn('parking_location_id', $locationIds));

        $bookings = Booking::query()->whereIn('parking_location_id', $locationIds);

        $providerEarnings = (int) Commission::query()
            ->where('provider_id', $provider->id)
            ->where('status', '!=', 'cancelled')
            ->sum('provider_amount');

        $pendingCommission = (int) Commission::query()
            ->where('provider_id', $provider->id)
            ->where('status', 'pending')
            ->sum('commission_amount');

        $capacity = (int) ParkingRate::query()
            ->whereIn('parking_location_id', $locationIds)
            ->where('is_active', true)
            ->sum('capacity');

        $currentlyParked = (clone $bookings)->where('status', Booking::STATUS_ACTIVE)->count();

        $start = now()->subDays(13)->startOfDay();
        $trendRows = (clone $paid)
            ->where('paid_at', '>=', $start)
            ->selectRaw('DATE(paid_at) as date, COUNT(*) as transactions, SUM(amount) as revenue')
            ->groupBy('date')
            ->orderBy('date')
            ->get()
            ->keyBy('date');

        $trend = collect(range(0, 13))->map(function (int $offset) use ($start, $trendRows) {
            $date = $start->copy()->addDays($offset)->toDateString();

            return [
                'date' => $date,
                'transactions' => (int) ($trendRows[$date]->transactions ?? 0),
                'revenue' => (int) ($trendRows[$date]->revenue ?? 0),
            ];
        });

        $byLocation = $provider->locations()->withCount([
            'bookings',
            'bookings as completed_bookings_count' => fn ($query) => $query->where('status', Booking::STATUS_COMPLETED),
        ])->get()->map(function ($location) {
            $revenue = (int) Payment::query()
                ->paid()
                ->whereHas('booking', fn ($builder) => $builder->where('parking_location_id', $location->id))
                ->sum('amount');

            return [
                'id' => $location->id,
                'name' => $location->name,
                'city' => $location->city,
                'status' => $location->status,
                'bookings_count' => $location->bookings_count,
                'completed_bookings_count' => $location->completed_bookings_count,
                'revenue' => $revenue,
            ];
        })->sortByDesc('revenue')->values();

        $rangeStart = $request->filled('start_date')
            ? Carbon::parse($request->string('start_date'))->startOfDay()
            : now()->startOfMonth();
        $rangeEnd = $request->filled('end_date')
            ? Carbon::parse($request->string('end_date'))->endOfDay()
            : now()->endOfDay();

        $rangeRevenue = (int) (clone $paid)
            ->whereBetween('paid_at', [$rangeStart, $rangeEnd])
            ->sum('amount');

        return response()->json([
            'data' => [
                'revenue_today' => (int) (clone $paid)->whereDate('paid_at', today())->sum('amount'),
                'revenue_month' => (int) (clone $paid)->whereMonth('paid_at', now()->month)->whereYear('paid_at', now()->year)->sum('amount'),
                'revenue_total' => (int) (clone $paid)->sum('amount'),
                'revenue_range' => $rangeRevenue,
                'range' => ['start' => $rangeStart->toDateString(), 'end' => $rangeEnd->toDateString()],
                'provider_earnings' => $providerEarnings,
                'pending_commission' => $pendingCommission,
                'bookings_total' => (clone $bookings)->count(),
                'bookings_today' => (clone $bookings)->whereDate('start_time', today())->count(),
                'active_bookings' => (clone $bookings)->where('status', Booking::STATUS_ACTIVE)->count(),
                'completed_bookings' => (clone $bookings)->where('status', Booking::STATUS_COMPLETED)->count(),
                'capacity' => $capacity,
                'currently_parked' => $currentlyParked,
                'occupancy_percentage' => $capacity > 0 ? round($currentlyParked / $capacity * 100, 1) : 0,
                'trend' => $trend,
                'by_location' => $byLocation,
            ],
        ]);
    }

    public function revenue(Request $request): JsonResponse
    {
        $provider = $this->provider($request);
        $data = $request->validate([
            'start_date' => ['nullable', 'date'],
            'end_date' => ['nullable', 'date', 'after_or_equal:start_date'],
            'group_by' => ['nullable', 'in:day,month'],
        ]);

        $start = Carbon::parse($data['start_date'] ?? now()->subDays(29)->toDateString())->startOfDay();
        $end = Carbon::parse($data['end_date'] ?? now()->toDateString())->endOfDay();
        $groupBy = $data['group_by'] ?? 'day';
        $format = $groupBy === 'month' ? '%Y-%m' : '%Y-%m-%d';

        $rows = Payment::query()
            ->paid()
            ->whereBetween('paid_at', [$start, $end])
            ->whereHas('booking.location', fn ($builder) => $builder->where('provider_id', $provider->id))
            ->selectRaw("DATE_FORMAT(paid_at, '{$format}') as period, COUNT(*) as transactions, SUM(amount) as revenue")
            ->groupBy('period')
            ->orderBy('period')
            ->get();

        return response()->json([
            'data' => [
                'start' => $start->toDateString(),
                'end' => $end->toDateString(),
                'group_by' => $groupBy,
                'rows' => $rows,
                'total' => (int) $rows->sum('revenue'),
            ],
        ]);
    }

    private function provider(Request $request): Provider
    {
        $provider = $request->user()->provider()->first();
        abort_unless($provider, 404, 'Profil usaha belum tersedia.');

        return $provider;
    }
}
