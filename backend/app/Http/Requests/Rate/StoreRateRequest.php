<?php

namespace App\Http\Requests\Rate;

use Illuminate\Foundation\Http\FormRequest;

class StoreRateRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'vehicle_type_id' => ['required', 'exists:vehicle_types,id'],
            'base_price' => ['required', 'integer', 'min:0', 'max:100000000'],
            'duration_unit_minutes' => ['sometimes', 'integer', 'min:15', 'max:1440'],
            'additional_price' => ['sometimes', 'integer', 'min:0', 'max:100000000'],
            'additional_unit_minutes' => ['sometimes', 'integer', 'min:15', 'max:1440'],
            'capacity' => ['required', 'integer', 'min:0', 'max:100000'],
            'is_active' => ['sometimes', 'boolean'],
        ];
    }
}
