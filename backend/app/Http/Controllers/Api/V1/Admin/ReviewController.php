<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\ReviewResource;
use App\Models\Review;
use App\Services\AuditLogger;
use App\Services\NotificationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Validation\Rule;

class ReviewController extends Controller
{
    public function __construct(
        private readonly AuditLogger $audit,
        private readonly NotificationService $notifications,
    ) {}

    public function index(Request $request): AnonymousResourceCollection
    {
        $filters = $request->validate([
            'status' => ['nullable', Rule::in(['published', 'hidden'])],
            'rating' => ['nullable', 'integer', 'between:1,5'],
            'location_id' => ['nullable', 'integer', 'exists:parking_locations,id'],
            'q' => ['nullable', 'string', 'max:100'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $query = Review::query()->with(['user', 'location', 'booking'])->latest();

        if (! empty($filters['status'])) {
            $query->where('status', $filters['status']);
        }

        if (! empty($filters['rating'])) {
            $query->where('rating', $filters['rating']);
        }

        if (! empty($filters['location_id'])) {
            $query->where('parking_location_id', $filters['location_id']);
        }

        if (! empty($filters['q'])) {
            $query->whereHas('user', fn ($builder) => $builder->where('name', 'like', '%'.$filters['q'].'%'));
        }

        return ReviewResource::collection(
            $query->paginate($filters['per_page'] ?? 20)->withQueryString()
        );
    }

    public function moderate(Request $request, Review $review): JsonResponse
    {
        $data = $request->validate([
            'action' => ['required', Rule::in(['publish', 'hide'])],
        ]);

        $review->forceFill([
            'status' => $data['action'] === 'publish' ? 'published' : 'hidden',
            'moderated_by' => $request->user()->id,
            'moderated_at' => now(),
        ])->save();

        Review::refreshLocationRating($review->location);
        $this->audit->log('review.moderated', $review, [], ['status' => $review->status]);

        $this->notifications->send(
            $review->user,
            $data['action'] === 'publish' ? 'Ulasan dipublikasikan' : 'Ulasan disembunyikan',
            $data['action'] === 'publish'
                ? 'Ulasan Anda telah dipublikasikan kembali.'
                : 'Ulasan Anda disembunyikan karena melanggar ketentuan.',
            ['review_id' => $review->id],
            '/app/reviews'
        );

        return response()->json([
            'message' => $data['action'] === 'publish' ? 'Ulasan dipublikasikan.' : 'Ulasan disembunyikan.',
            'data' => (new ReviewResource($review->fresh(['user', 'location', 'booking'])))->resolve(),
        ]);
    }
}
