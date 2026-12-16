<?php

return [
    'gateway' => env('PAYMENT_GATEWAY', 'mock'),

    'commission_percentage' => (float) env('PLATFORM_COMMISSION_PERCENTAGE', 10),

    'mock' => [
        'webhook_secret' => env('MOCK_WEBHOOK_SECRET', 'mock-webhook-secret'),
    ],

    'midtrans' => [
        'merchant_id' => env('MIDTRANS_MERCHANT_ID'),
        'client_key' => env('MIDTRANS_CLIENT_KEY'),
        'server_key' => env('MIDTRANS_SERVER_KEY'),
        'is_production' => (bool) env('MIDTRANS_IS_PRODUCTION', false),
        'is_sanitized' => (bool) env('MIDTRANS_IS_SANITIZED', true),
        'is_3ds' => (bool) env('MIDTRANS_IS_3DS', true),
    ],
];
