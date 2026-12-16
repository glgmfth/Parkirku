<?php

namespace App\Http\Controllers\Api\V1\User;

use App\Http\Controllers\Controller;
use App\Http\Requests\Complaint\StoreComplaintRequest;
use App\Http\Resources\ComplaintResource;
use App\Models\Complaint;
use App\Models\User;
use App\Services\NotificationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class ComplaintController extends Controller
{
    public function __construct(private readonly NotificationService $notifications) {}

    public function index(Request $request): AnonymousResourceCollection
    {
        return ComplaintResource::collection(
            Complaint::query()
                ->where('user_id', $request->user()->id)
                ->with(['booking', 'user'])
                ->latest()
                ->paginate(10)
        );
    }

    public function store(StoreComplaintRequest $request): JsonResponse
    {
        $data = $request->validated();

        if (! empty($data['booking_id'])) {
            $owned = $request->user()->bookings()->whereKey($data['booking_id'])->exists();
            abort_unless($owned, 403, 'Anda tidak berhak mengaitkan komplain dengan reservasi ini.');
        }

        $complaint = Complaint::create([
            'user_id' => $request->user()->id,
            'booking_id' => $data['booking_id'] ?? null,
            'subject' => $data['subject'],
            'message' => $data['message'],
            'status' => 'open',
        ]);

        User::role('admin')->get()->each(function (User $admin) use ($complaint) {
            $this->notifications->send(
                $admin,
                'Komplain baru',
                $complaint->subject,
                ['complaint_id' => $complaint->id],
                '/app/admin/complaints'
            );
        });

        return response()->json([
            'message' => 'Komplain berhasil dikirim. Tim kami akan menindaklanjuti.',
            'data' => (new ComplaintResource($complaint->load(['booking', 'user'])))->resolve(),
        ], 201);
    }

    public function show(Request $request, Complaint $complaint): ComplaintResource
    {
        abort_unless($complaint->user_id === $request->user()->id, 403, 'Anda tidak berhak mengakses komplain ini.');

        return new ComplaintResource($complaint->load(['booking', 'user']));
    }
}
