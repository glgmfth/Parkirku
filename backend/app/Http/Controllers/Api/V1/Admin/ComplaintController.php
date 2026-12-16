<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Complaint\RespondComplaintRequest;
use App\Http\Resources\ComplaintResource;
use App\Models\Complaint;
use App\Services\AuditLogger;
use App\Services\NotificationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Validation\Rule;

class ComplaintController extends Controller
{
    public function __construct(
        private readonly AuditLogger $audit,
        private readonly NotificationService $notifications,
    ) {}

    public function index(Request $request): AnonymousResourceCollection
    {
        $filters = $request->validate([
            'status' => ['nullable', Rule::in(['open', 'in_progress', 'resolved', 'rejected'])],
            'q' => ['nullable', 'string', 'max:100'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $query = Complaint::query()->with(['user', 'booking.location'])->latest();

        if (! empty($filters['status'])) {
            $query->where('status', $filters['status']);
        }

        if (! empty($filters['q'])) {
            $search = $filters['q'];
            $query->where(fn ($builder) => $builder
                ->where('subject', 'like', "%{$search}%")
                ->orWhereHas('user', fn ($user) => $user
                    ->where('name', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%")));
        }

        return ComplaintResource::collection(
            $query->paginate($filters['per_page'] ?? 20)->withQueryString()
        );
    }

    public function show(Complaint $complaint): ComplaintResource
    {
        return new ComplaintResource($complaint->load(['user', 'booking.location']));
    }

    public function respond(RespondComplaintRequest $request, Complaint $complaint): JsonResponse
    {
        $data = $request->validated();

        if ($complaint->status === 'resolved') {
            return response()->json(['message' => 'Komplain ini sudah diselesaikan.'], 422);
        }

        $complaint->forceFill([
            'response' => $data['response'],
            'status' => $data['status'] ?? 'resolved',
            'responded_by' => $request->user()->id,
            'responded_at' => now(),
        ])->save();

        $this->audit->log('complaint.responded', $complaint, [], ['status' => $complaint->status]);
        $this->notifications->send(
            $complaint->user,
            'Tanggapan komplain',
            "Komplain \"{$complaint->subject}\" telah ditanggapi: {$data['response']}",
            ['complaint_id' => $complaint->id],
            '/app/complaints'
        );

        return response()->json([
            'message' => 'Tanggapan komplain berhasil dikirim.',
            'data' => (new ComplaintResource($complaint->fresh(['user', 'booking.location'])))->resolve(),
        ]);
    }
}
