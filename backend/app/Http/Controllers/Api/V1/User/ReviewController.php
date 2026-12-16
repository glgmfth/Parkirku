<?php

namespace App\Http\Controllers\Api\V1\User;

use App\Http\Controllers\Controller;
use App\Http\Requests\Review\StoreReviewRequest;
use App\Http\Resources\ReviewResource;
use App\Models\Booking;
use App\Models\Review;
use App\Services\AuditLogger;
use App\Services\NotificationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class ReviewController extends Controller
{
    public function __construct(
        private readonly NotificationService $notifications,
        private readonly AuditLogger $audit,
    ) {}

    public function index(Request $request): AnonymousResourceCollection
    {
        return ReviewResource::collection(
            Review::query()
                ->where('user_id', $request->user()->id)
                ->with(['location', 'booking'])
                ->latest()
                ->paginate(10)
        );
    }

    public function store(StoreReviewRequest $request): JsonResponse
    {
        $data = $request->validated();
        $booking = Booking::query()->with('location.provider')->findOrFail($data['booking_id']);

        if ($booking->user_id !== $request->user()->id) {
            abort(403, 'Anda tidak berhak mengulas reservasi ini.');
        }

        if ($booking->status !== Booking::STATUS_COMPLETED) {
            throw ValidationException::withMessages([
                'booking_id' => ['Ulasan hanya dapat diberikan setelah parkir selesai.'],
            ]);
        }

        if ($booking->review()->exists()) {
            throw ValidationException::withMessages([
                'booking_id' => ['Reservasi ini sudah pernah diulas.'],
            ]);
        }

        $review = DB::transaction(function () use ($request, $booking, $data) {
            $review = Review::create([
                'user_id' => $request->user()->id,
                'parking_location_id' => $booking->parking_location_id,
                'booking_id' => $booking->id,
                'rating' => $data['rating'],
                'comment' => $data['comment'] ?? null,
                'status' => 'published',
            ]);

            Review::refreshLocationRating($booking->location);

            return $review;
        });

        $this->audit->log('review.created', $review, [], ['rating' => $review->rating]);
        $this->notifications->sendToProvider(
            $booking->location?->provider,
            'Ulasan baru',
            "Ulasan {$review->rating} bintang diterima untuk {$booking->location->name}.",
            ['review_id' => $review->id],
            '/app/provider/reviews'
        );

        return response()->json([
            'message' => 'Terima kasih, ulasan Anda telah dipublikasikan.',
            'data' => (new ReviewResource($review->load(['user', 'location', 'booking'])))->resolve(),
        ], 201);
    }
}
