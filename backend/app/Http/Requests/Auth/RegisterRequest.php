<?php

namespace App\Http\Requests\Auth;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;

class RegisterRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:100'],
            'email' => ['required', 'string', 'email', 'max:150', Rule::unique('users', 'email')],
            'phone' => ['required', 'string', 'max:20', 'regex:/^(?:\+62|62|0)8[1-9][0-9]{6,11}$/'],
            'password' => ['required', 'confirmed', Password::min(8)],
            'role' => ['required', Rule::in(['user', 'provider'])],
            'terms' => ['accepted'],

            'business_name' => ['required_if:role,provider', 'nullable', 'string', 'max:150'],
            'business_address' => ['required_if:role,provider', 'nullable', 'string', 'max:255'],
            'city' => ['required_if:role,provider', 'nullable', 'string', 'max:100'],
            'province' => ['nullable', 'string', 'max:100'],
        ];
    }
}
