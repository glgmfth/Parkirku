<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('parking_rates', function (Blueprint $table) {
            $table->id();
            $table->foreignId('parking_location_id')->constrained()->cascadeOnDelete();
            $table->foreignId('vehicle_type_id')->constrained();
            $table->unsignedInteger('base_price')->default(0);
            $table->unsignedSmallInteger('duration_unit_minutes')->default(60);
            $table->unsignedInteger('additional_price')->default(0);
            $table->unsignedSmallInteger('additional_unit_minutes')->default(60);
            $table->unsignedSmallInteger('capacity')->default(0);
            $table->boolean('is_active')->default(true);
            $table->timestamps();

            $table->unique(['parking_location_id', 'vehicle_type_id']);
            $table->index(['parking_location_id', 'is_active']);
        });

        Schema::create('parking_slots', function (Blueprint $table) {
            $table->id();
            $table->foreignId('parking_location_id')->constrained()->cascadeOnDelete();
            $table->foreignId('vehicle_type_id')->constrained();
            $table->string('slot_code', 20);
            $table->enum('status', ['available', 'reserved', 'occupied', 'maintenance'])->default('available');
            $table->string('note')->nullable();
            $table->timestamps();

            $table->unique(['parking_location_id', 'slot_code']);
            $table->index(['parking_location_id', 'vehicle_type_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('parking_slots');
        Schema::dropIfExists('parking_rates');
    }
};
