<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('bookings', function (Blueprint $table) {
            $table->id();
            $table->string('booking_code', 20)->unique();
            $table->string('qr_token', 64)->unique();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('vehicle_id')->constrained();
            $table->foreignId('parking_location_id')->constrained();
            $table->foreignId('parking_slot_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('vehicle_type_id')->constrained();
            $table->timestamp('start_time');
            $table->timestamp('end_time');
            $table->unsignedSmallInteger('duration_minutes');
            $table->timestamp('actual_checkin')->nullable();
            $table->timestamp('actual_checkout')->nullable();
            $table->unsignedInteger('base_amount')->default(0);
            $table->unsignedInteger('extension_amount')->default(0);
            $table->unsignedInteger('discount_amount')->default(0);
            $table->unsignedInteger('total_price')->default(0);
            $table->enum('status', ['pending_payment', 'confirmed', 'active', 'completed', 'cancelled', 'expired', 'refunded'])
                ->default('pending_payment');
            $table->timestamp('expires_at')->nullable();
            $table->timestamp('cancelled_at')->nullable();
            $table->string('cancel_reason')->nullable();
            $table->foreignId('checked_in_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('checked_out_by')->nullable()->constrained('users')->nullOnDelete();
            $table->text('notes')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->index(['parking_location_id', 'vehicle_type_id', 'start_time', 'end_time'], 'bookings_availability_idx');
            $table->index(['user_id', 'status']);
            $table->index(['status', 'expires_at']);
            $table->index(['parking_location_id', 'status', 'actual_checkin']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('bookings');
    }
};
