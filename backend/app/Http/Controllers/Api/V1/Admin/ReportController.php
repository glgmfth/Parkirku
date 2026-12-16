<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\Commission;
use App\Models\ParkingLocation;
use App\Models\Payment;
use App\Models\Provider;
use App\Models\Refund;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ReportController extends Controller
{
    public function summary(Request $request): JsonResponse
    {
        $rangeStart = $request->filled('start_date')
            ? Carbon::parse($request->string('start_date'))->startOfDay()
            : now()->startOfMonth();
        $rangeEnd = $request->filled('end_date')
            ? Carbon::parse($request->string('end_date'))->endOfDay()
            : now()->endOfDay();

        $paidInRange = Payment::query()->paid()->whereBetween('paid_at', [$rangeStart, $rangeEnd]);

        return response()->json([
            'data' => [
                'range' => ['start' => $rangeStart->toDateString(), 'end' => $rangeEnd->toDateString()],
                'users' => [
                    'total' => User::count(),
                    'customers' => User::role('user')->count(),
                    'providers' => User::role('provider')->count(),
                    'admins' => User::role('admin')->count(),
                    'active' => User::where('status', 'active')->count(),
                ],
                'providers' => [
                    'total' => Provider::count(),
                    'approved' => Provider::where('verification_status', 'approved')->count(),
                    'pending_review' => Provider::whereIn('verification_status', ['pending', 'under_review'])->count(),
                    'rejected' => Provider::where('verification_status', 'rejected')->count(),
                    'suspended' => Provider::where('verification_status', 'suspended')->count(),
                ],
                'locations' => [
                    'total' => ParkingLocation::count(),
                    'approved' => ParkingLocation::where('status', 'approved')->count(),
                    'pending' => ParkingLocation::where('status', 'pending')->count(),
                    'rejected' => ParkingLocation::where('status', 'rejected')->count(),
                ],
                'bookings' => [
                    'total' => Booking::count(),
                    'pending_payment' => Booking::where('status', 'pending_payment')->count(),
                    'confirmed' => Booking::where('status', 'confirmed')->count(),
                    'active' => Booking::where('status', 'active')->count(),
                    'completed' => Booking::where('status', 'completed')->count(),
                    'cancelled' => Booking::where('status', 'cancelled')->count(),
                    'today' => Booking::whereDate('start_time', today())->count(),
                ],
                'payments' => [
                    'paid_count' => (clone $paidInRange)->count(),
                    'gross_revenue' => (int) (clone $paidInRange)->sum('amount'),
                    'revenue_today' => (int) Payment::paid()->whereDate('paid_at', today())->sum('amount'),
                    'revenue_total' => (int) Payment::paid()->sum('amount'),
                ],
                'commissions' => [
                    'total' => (int) Commission::where('status', '!=', 'cancelled')->sum('commission_amount'),
                    'pending' => (int) Commission::where('status', 'pending')->sum('commission_amount'),
                    'settled' => (int) Commission::where('status', 'settled')->sum('commission_amount'),
                ],
                'refunds' => [
                    'requested' => Refund::where('status', 'requested')->count(),
                    'approved' => Refund::where('status', 'approved')->count(),
                    'processed' => Refund::where('status', 'processed')->count(),
                    'total_processed_amount' => (int) Refund::where('status', 'processed')->sum('amount'),
                ],
            ],
        ]);
    }

    public function revenue(Request $request): JsonResponse
    {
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

    public function topProviders(Request $request): JsonResponse
    {
        $limit = (int) $request->integer('limit', 10);
        $limit = max(1, min($limit, 50));

        $rows = DB::table('payments')
            ->join('bookings', 'bookings.id', '=', 'payments.booking_id')
            ->join('parking_locations', 'parking_locations.id', '=', 'bookings.parking_location_id')
            ->join('providers', 'providers.id', '=', 'parking_locations.provider_id')
            ->where('payments.status', 'paid')
            ->selectRaw('providers.id, providers.business_name, providers.city, COUNT(payments.id) as transactions, SUM(payments.amount) as revenue')
            ->groupBy('providers.id', 'providers.business_name', 'providers.city')
            ->orderByDesc('revenue')
            ->limit($limit)
            ->get();

        return response()->json(['data' => $rows]);
    }

    public function locationsByCity(): JsonResponse
    {
        $cities = ParkingLocation::query()
            ->select('city')
            ->selectRaw('COUNT(*) as locations_count')
            ->groupBy('city')
            ->orderByDesc('locations_count')
            ->get();

        $revenueByCity = DB::table('payments')
            ->join('bookings', 'bookings.id', '=', 'payments.booking_id')
            ->join('parking_locations', 'parking_locations.id', '=', 'bookings.parking_location_id')
            ->where('payments.status', 'paid')
            ->selectRaw('parking_locations.city, SUM(payments.amount) as revenue, COUNT(payments.id) as transactions')
            ->groupBy('parking_locations.city')
            ->get()
            ->keyBy('city');

        return response()->json([
            'data' => $cities->map(fn ($row) => [
                'city' => $row->city,
                'locations_count' => (int) $row->locations_count,
                'revenue' => (int) ($revenueByCity[$row->city]->revenue ?? 0),
                'transactions' => (int) ($revenueByCity[$row->city]->transactions ?? 0),
            ])->values(),
        ]);
    }
}
