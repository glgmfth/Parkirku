<?php

use App\Http\Controllers\Api\V1\Admin\AdminController;
use App\Http\Controllers\Api\V1\Admin\AuditLogController;
use App\Http\Controllers\Api\V1\Admin\BookingController as AdminBookingController;
use App\Http\Controllers\Api\V1\Admin\CommissionController as AdminCommissionController;
use App\Http\Controllers\Api\V1\Admin\ComplaintController as AdminComplaintController;
use App\Http\Controllers\Api\V1\Admin\LocationController as AdminLocationController;
use App\Http\Controllers\Api\V1\Admin\PaymentController as AdminPaymentController;
use App\Http\Controllers\Api\V1\Admin\PromoController as AdminPromoController;
use App\Http\Controllers\Api\V1\Admin\ProviderController as AdminProviderController;
use App\Http\Controllers\Api\V1\Admin\RefundController as AdminRefundController;
use App\Http\Controllers\Api\V1\Admin\ReportController as AdminReportController;
use App\Http\Controllers\Api\V1\Admin\ReviewController as AdminReviewController;
use App\Http\Controllers\Api\V1\Admin\SettingController;
use App\Http\Controllers\Api\V1\Admin\UserController as AdminUserController;
use App\Http\Controllers\Api\V1\Auth\AuthController;
use App\Http\Controllers\Api\V1\DashboardController;
use App\Http\Controllers\Api\V1\HealthController;
use App\Http\Controllers\Api\V1\PaymentWebhookController;
use App\Http\Controllers\Api\V1\Provider\BookingController as ProviderBookingController;
use App\Http\Controllers\Api\V1\Provider\CommissionController as ProviderCommissionController;
use App\Http\Controllers\Api\V1\Provider\ComplaintController as ProviderComplaintController;
use App\Http\Controllers\Api\V1\Provider\DocumentController as ProviderDocumentController;
use App\Http\Controllers\Api\V1\Provider\LocationController as ProviderLocationController;
use App\Http\Controllers\Api\V1\Provider\ProviderProfileController;
use App\Http\Controllers\Api\V1\Provider\RateController as ProviderRateController;
use App\Http\Controllers\Api\V1\Provider\ReportController as ProviderReportController;
use App\Http\Controllers\Api\V1\Provider\ReviewController as ProviderReviewController;
use App\Http\Controllers\Api\V1\Provider\SlotController as ProviderSlotController;
use App\Http\Controllers\Api\V1\Public\LocationController as PublicLocationController;
use App\Http\Controllers\Api\V1\Public\PromoController as PublicPromoController;
use App\Http\Controllers\Api\V1\Public\VehicleTypeController;
use App\Http\Controllers\Api\V1\User\BookingController as UserBookingController;
use App\Http\Controllers\Api\V1\User\ComplaintController as UserComplaintController;
use App\Http\Controllers\Api\V1\User\NotificationController;
use App\Http\Controllers\Api\V1\User\PaymentController as UserPaymentController;
use App\Http\Controllers\Api\V1\User\ProfileController;
use App\Http\Controllers\Api\V1\User\ReviewController as UserReviewController;
use App\Http\Controllers\Api\V1\User\VehicleController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function () {
    Route::get('health', HealthController::class);

    Route::prefix('auth')->group(function () {
        Route::post('register', [AuthController::class, 'register'])->middleware('throttle:6,1');
        Route::post('login', [AuthController::class, 'login'])->middleware('throttle:10,1');
        Route::post('forgot-password', [AuthController::class, 'forgotPassword'])->middleware('throttle:5,1');
        Route::post('reset-password', [AuthController::class, 'resetPassword'])->middleware('throttle:5,1');

        Route::middleware('auth:sanctum')->group(function () {
            Route::get('me', [AuthController::class, 'me']);
            Route::post('logout', [AuthController::class, 'logout']);
        });
    });

    // Public discovery & payment callbacks
    Route::get('vehicle-types', [VehicleTypeController::class, 'index']);
    Route::get('locations', [PublicLocationController::class, 'index']);
    Route::get('locations/{location:slug}/reviews', [PublicLocationController::class, 'reviews']);
    Route::get('locations/{location:slug}/availability', [PublicLocationController::class, 'availability']);
    Route::get('locations/{location:slug}', [PublicLocationController::class, 'show']);
    Route::get('promos', [PublicPromoController::class, 'index']);
    Route::post('promos/validate', [PublicPromoController::class, 'validatePromo'])->middleware('throttle:30,1');
    Route::post('payments/webhook/midtrans', [PaymentWebhookController::class, 'midtrans'])->middleware('throttle:120,1');
    Route::post('payments/webhook/mock', [PaymentWebhookController::class, 'mock'])->middleware('throttle:120,1');

    Route::middleware(['auth:sanctum', 'active'])->group(function () {
        Route::get('dashboard', DashboardController::class);

        Route::get('user/profile', [ProfileController::class, 'show']);
        Route::put('user/profile', [ProfileController::class, 'update']);
        Route::put('user/password', [ProfileController::class, 'password']);

        Route::get('notifications', [NotificationController::class, 'index']);
        Route::get('notifications/unread-count', [NotificationController::class, 'unreadCount']);
        Route::post('notifications/read-all', [NotificationController::class, 'markAllRead']);
        Route::post('notifications/{notification}/read', [NotificationController::class, 'markRead']);
        Route::delete('notifications/{notification}', [NotificationController::class, 'destroy']);

        // Customer area
        Route::middleware('role:user')->group(function () {
            Route::apiResource('vehicles', VehicleController::class);
            Route::post('vehicles/{vehicle}/primary', [VehicleController::class, 'setPrimary']);

            Route::get('bookings', [UserBookingController::class, 'index']);
            Route::post('bookings', [UserBookingController::class, 'store']);
            Route::get('bookings/{booking}', [UserBookingController::class, 'show']);
            Route::post('bookings/{booking}/cancel', [UserBookingController::class, 'cancel']);
            Route::post('bookings/{booking}/extend', [UserBookingController::class, 'extend']);
            Route::post('bookings/{booking}/pay', [UserBookingController::class, 'pay']);
            Route::post('bookings/{booking}/extensions/{extension}/pay', [UserBookingController::class, 'payExtension']);

            Route::get('payments', [UserPaymentController::class, 'index']);
            Route::get('payments/{payment}', [UserPaymentController::class, 'show']);
            Route::post('payments/{payment}/mock-pay', [UserPaymentController::class, 'mockPay']);

            Route::get('reviews', [UserReviewController::class, 'index']);
            Route::post('reviews', [UserReviewController::class, 'store']);
        });

        Route::get('complaints', [UserComplaintController::class, 'index']);
        Route::post('complaints', [UserComplaintController::class, 'store']);
        Route::get('complaints/{complaint}', [UserComplaintController::class, 'show']);

        // Provider area
        Route::middleware('role:provider')->prefix('provider')->group(function () {
            Route::get('profile', [ProviderProfileController::class, 'show']);
            Route::put('profile', [ProviderProfileController::class, 'update']);
            Route::post('profile/submit-verification', [ProviderProfileController::class, 'submitVerification']);

            Route::get('documents', [ProviderDocumentController::class, 'index']);
            Route::post('documents', [ProviderDocumentController::class, 'store']);
            Route::delete('documents/{document}', [ProviderDocumentController::class, 'destroy']);

            Route::get('locations', [ProviderLocationController::class, 'index']);
            Route::post('locations', [ProviderLocationController::class, 'store']);
            Route::get('locations/{location}', [ProviderLocationController::class, 'show']);
            Route::put('locations/{location}', [ProviderLocationController::class, 'update']);
            Route::delete('locations/{location}', [ProviderLocationController::class, 'destroy']);
            Route::post('locations/{location}/submit', [ProviderLocationController::class, 'submit']);
            Route::post('locations/{location}/photos', [ProviderLocationController::class, 'storePhoto']);
            Route::delete('locations/{location}/photos/{photo}', [ProviderLocationController::class, 'destroyPhoto']);
            Route::post('locations/{location}/photos/{photo}/cover', [ProviderLocationController::class, 'setCoverPhoto']);
            Route::put('locations/{location}/hours', [ProviderLocationController::class, 'hours']);

            Route::get('locations/{location}/rates', [ProviderRateController::class, 'index']);
            Route::post('locations/{location}/rates', [ProviderRateController::class, 'store']);
            Route::put('locations/{location}/rates/{rate}', [ProviderRateController::class, 'update']);
            Route::delete('locations/{location}/rates/{rate}', [ProviderRateController::class, 'destroy']);

            Route::get('locations/{location}/slots', [ProviderSlotController::class, 'index']);
            Route::post('locations/{location}/slots/generate', [ProviderSlotController::class, 'generate']);
            Route::put('locations/{location}/slots/{slot}', [ProviderSlotController::class, 'update']);
            Route::delete('locations/{location}/slots/{slot}', [ProviderSlotController::class, 'destroy']);

            Route::get('bookings/validate-qr', [ProviderBookingController::class, 'validateQr']);
            Route::get('bookings', [ProviderBookingController::class, 'index']);
            Route::get('bookings/{booking}', [ProviderBookingController::class, 'show']);
            Route::post('bookings/{booking}/check-in', [ProviderBookingController::class, 'checkIn']);
            Route::post('bookings/{booking}/check-out', [ProviderBookingController::class, 'checkOut']);

            Route::get('reports/summary', [ProviderReportController::class, 'summary']);
            Route::get('reports/revenue', [ProviderReportController::class, 'revenue']);

            Route::get('commissions', [ProviderCommissionController::class, 'index']);
            Route::get('commissions/summary', [ProviderCommissionController::class, 'summary']);

            Route::get('reviews', [ProviderReviewController::class, 'index']);

            Route::get('complaints', [ProviderComplaintController::class, 'index']);
            Route::get('complaints/{complaint}', [ProviderComplaintController::class, 'show']);
        });

        // Admin area
        Route::middleware('role:admin')->prefix('admin')->group(function () {
            Route::get('users', [AdminUserController::class, 'index']);
            Route::get('users/{user}', [AdminUserController::class, 'show']);
            Route::put('users/{user}', [AdminUserController::class, 'update']);
            Route::delete('users/{user}', [AdminUserController::class, 'destroy']);

            Route::get('providers', [AdminProviderController::class, 'index']);
            Route::get('providers/{provider}', [AdminProviderController::class, 'show']);
            Route::post('providers/{provider}/verify', [AdminProviderController::class, 'verify']);
            Route::get('providers/{provider}/documents', [AdminProviderController::class, 'documents']);

            Route::get('locations', [AdminLocationController::class, 'index']);
            Route::get('locations/{location}', [AdminLocationController::class, 'show']);
            Route::post('locations/{location}/moderate', [AdminLocationController::class, 'moderate']);

            Route::get('bookings', [AdminBookingController::class, 'index']);
            Route::get('bookings/{booking}', [AdminBookingController::class, 'show']);

            Route::get('payments', [AdminPaymentController::class, 'index']);
            Route::get('payments/{payment}', [AdminPaymentController::class, 'show']);

            Route::get('refunds', [AdminRefundController::class, 'index']);
            Route::post('refunds/{refund}/approve', [AdminRefundController::class, 'approve']);
            Route::post('refunds/{refund}/reject', [AdminRefundController::class, 'reject']);
            Route::post('refunds/{refund}/process', [AdminRefundController::class, 'process']);

            Route::get('commissions', [AdminCommissionController::class, 'index']);
            Route::get('commissions/summary', [AdminCommissionController::class, 'summary']);
            Route::post('commissions/settle', [AdminCommissionController::class, 'settle']);

            Route::get('promos', [AdminPromoController::class, 'index']);
            Route::post('promos', [AdminPromoController::class, 'store']);
            Route::put('promos/{promo}', [AdminPromoController::class, 'update']);
            Route::delete('promos/{promo}', [AdminPromoController::class, 'destroy']);

            Route::get('reviews', [AdminReviewController::class, 'index']);
            Route::post('reviews/{review}/moderate', [AdminReviewController::class, 'moderate']);

            Route::get('complaints', [AdminComplaintController::class, 'index']);
            Route::get('complaints/{complaint}', [AdminComplaintController::class, 'show']);
            Route::post('complaints/{complaint}/respond', [AdminComplaintController::class, 'respond']);

            Route::get('reports/summary', [AdminReportController::class, 'summary']);
            Route::get('reports/revenue', [AdminReportController::class, 'revenue']);
            Route::get('reports/top-providers', [AdminReportController::class, 'topProviders']);
            Route::get('reports/locations-by-city', [AdminReportController::class, 'locationsByCity']);

            Route::get('audit-logs', [AuditLogController::class, 'index']);

            Route::get('settings', [SettingController::class, 'index']);
            Route::put('settings', [SettingController::class, 'update']);

            Route::get('admins', [AdminController::class, 'index']);
            Route::post('admins', [AdminController::class, 'store']);
            Route::put('admins/{user}', [AdminController::class, 'update']);
            Route::delete('admins/{user}', [AdminController::class, 'destroy']);
        });
    });
});
