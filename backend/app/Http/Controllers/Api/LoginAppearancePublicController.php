<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ContentSnapshot;
use App\Models\LoginAppearance;
use App\Support\LoginAppearanceDefaults;
use Illuminate\Http\JsonResponse;

class LoginAppearancePublicController extends Controller
{
    public function show(): JsonResponse
    {
        $row = LoginAppearance::current();

        // Visitors always get the last published version; drafts stay private once anything has been published.
        $snapshot = ContentSnapshot::query()
            ->where('surface', 'admin_login')
            ->where('subject_id', $row->id)
            ->latest('id')
            ->first();

        if ($snapshot) {
            return response()->json([
                'data' => [
                    'status' => 'published',
                    'config' => LoginAppearanceDefaults::merge($snapshot->payload['config'] ?? []),
                ],
                'message' => 'Login appearance',
            ]);
        }

        return response()->json([
            'data' => [
                'status' => $row->status,
                'config' => $row->resolvedConfig(),
            ],
            'message' => 'Login appearance',
        ]);
    }
}
