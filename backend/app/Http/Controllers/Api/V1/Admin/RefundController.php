<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\RefundResource;
use App\Models\Refund;
use App\Services\AuditLogger;
use App\Services\RefundService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Validation\Rule;

class RefundController extends Controller
{
    public function __construct(
        private readonly RefundService $refunds,
        private readonly AuditLogger $audit,
    ) {}

    public function index(Request $request): AnonymousResourceCollection
    {
        $filters = $request->validate([
            'status' => ['nullable', Rule::in(['requested', 'approved', 'rejected', 'processed'])],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $query = Refund::query()
            ->with(['booking.user', 'booking.location', 'payment'])
            ->latest();

        if (! empty($filters['status'])) {
            $query->where('status', $filters['status']);
        }

        return RefundResource::collection(
            $query->paginate($filters['per_page'] ?? 20)->withQueryString()
        );
    }

    public function approve(Request $request, Refund $refund): JsonResponse
    {
        $refund = $this->refunds->approve($refund, $request->user());
        $this->audit->log('refund.approved', $refund, [], ['amount' => $refund->amount]);

        return response()->json([
            'message' => 'Refund disetujui. Lanjutkan proses pengembalian dana.',
            'data' => (new RefundResource($refund->load(['booking.user', 'payment'])))->resolve(),
        ]);
    }

    public function reject(Request $request, Refund $refund): JsonResponse
    {
        $data = $request->validate([
            'reason' => ['required', 'string', 'max:500'],
        ]);

        $refund = $this->refunds->reject($refund, $request->user(), $data['reason']);
        $this->audit->log('refund.rejected', $refund, [], ['reason' => $data['reason']]);

        return response()->json([
            'message' => 'Refund ditolak.',
            'data' => (new RefundResource($refund->load(['booking.user', 'payment'])))->resolve(),
        ]);
    }

    public function process(Request $request, Refund $refund): JsonResponse
    {
        $refund = $this->refunds->process($refund, $request->user());
        $this->audit->log('refund.processed', $refund, [], ['amount' => $refund->amount]);

        return response()->json([
            'message' => 'Refund ditandai selesai diproses.',
            'data' => (new RefundResource($refund->load(['booking.user', 'payment'])))->resolve(),
        ]);
    }
}
