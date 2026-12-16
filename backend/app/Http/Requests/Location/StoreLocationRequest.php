<?php

namespace App\Http\Requests\Location;

use Illuminate\Foundation\Http\FormRequest;

class StoreLocationRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:150'],
            'description' => ['nullable', 'string', 'max:2000'],
            'address' => ['required', 'string', 'max:255'],
            'city' => ['required', 'string', 'max:100'],
            'province' => ['nullable', 'string', 'max:100'],
            'postal_code' => ['nullable', 'string', 'max:10'],
            'latitude' => ['required', 'numeric', 'between:-90,90'],
            'longitude' => ['required', 'numeric', 'between:-180,180'],
            'phone' => ['nullable', 'string', 'max:20'],
            'opening_time' => ['required_unless:is_24_hours,true', 'nullable', 'date_format:H:i'],
            'closing_time' => ['required_unless:is_24_hours,true', 'nullable', 'date_format:H:i'],
            'is_24_hours' => ['sometimes', 'boolean'],
            'facilities' => ['nullable', 'array', 'max:20'],
            'facilities.*' => ['string', 'max:50'],
        ];
    }
}
