<?php

namespace App\Http\Requests\Promo;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdatePromoRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'code' => [
                'sometimes', 'required', 'string', 'max:30',
                Rule::unique('promos', 'code')->ignore($this->route('promo')),
            ],
            'name' => ['sometimes', 'required', 'string', 'max:100'],
            'type' => ['sometimes', 'required', 'in:percentage,fixed'],
            'value' => ['sometimes', 'required', 'integer', 'min:1', 'max:10000000'],
            'max_discount' => ['sometimes', 'nullable', 'integer', 'min:1', 'max:100000000'],
            'min_transaction' => ['sometimes', 'integer', 'min:0', 'max:100000000'],
            'quota' => ['sometimes', 'nullable', 'integer', 'min:1', 'max:1000000'],
            'starts_at' => ['sometimes', 'nullable', 'date'],
            'ends_at' => ['sometimes', 'nullable', 'date'],
            'is_active' => ['sometimes', 'boolean'],
        ];
    }
}
