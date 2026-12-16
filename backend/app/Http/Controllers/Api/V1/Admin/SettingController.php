<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\Setting;
use App\Services\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Validation\Rule;

class SettingController extends Controller
{
    public function __construct(private readonly AuditLogger $audit) {}

    public function index(): JsonResponse
    {
        $settings = Setting::query()->orderBy('group')->orderBy('key')->get()->map(function (Setting $setting) {
            $decoded = json_decode($setting->value, true);

            return [
                'id' => $setting->id,
                'key' => $setting->key,
                'value' => json_last_error() === JSON_ERROR_NONE ? $decoded : $setting->value,
                'raw_value' => $setting->value,
                'group' => $setting->group,
                'type' => $setting->type,
                'updated_at' => $setting->updated_at?->toIso8601String(),
            ];
        });

        return response()->json([
            'data' => [
                'settings' => $settings,
                'groups' => $settings->pluck('group')->unique()->values(),
                'payment' => [
                    'gateway' => config('payment.gateway'),
                    'midtrans_configured' => (bool) config('payment.midtrans.server_key'),
                    'midtrans_production' => (bool) config('payment.midtrans.is_production'),
                    'commission_percentage' => (float) Setting::get('commission_percentage', config('payment.commission_percentage', 10)),
                ],
            ],
        ]);
    }

    public function update(Request $request): JsonResponse
    {
        $data = $request->validate([
            'settings' => ['required', 'array', 'min:1'],
            'settings.*.key' => ['required', 'string', 'max:100'],
            'settings.*.value' => ['nullable'],
            'settings.*.group' => ['nullable', 'string', 'max:50'],
            'settings.*.type' => ['nullable', Rule::in(['string', 'integer', 'boolean', 'json'])],
        ]);

        $updated = [];

        foreach ($data['settings'] as $item) {
            $existing = Setting::query()->where('key', $item['key'])->first();
            $type = $item['type'] ?? $existing?->type ?? 'string';
            $group = $item['group'] ?? $existing?->group ?? 'general';

            if ($type === 'integer' && ! is_numeric($item['value'] ?? null)) {
                return response()->json(['message' => "Nilai {$item['key']} harus berupa angka."], 422);
            }

            $setting = Setting::put($item['key'], $item['value'] ?? null, $group, $type);
            $setting->forceFill(['updated_by' => $request->user()->id])->save();
            Cache::forget('settings.'.$item['key']);

            $updated[] = [
                'key' => $setting->key,
                'value' => $item['value'] ?? null,
                'group' => $setting->group,
                'type' => $setting->type,
            ];
        }

        $this->audit->log('settings.updated', null, [], ['settings' => $updated]);

        return response()->json([
            'message' => count($updated).' pengaturan berhasil diperbarui.',
            'data' => $updated,
        ]);
    }
}
