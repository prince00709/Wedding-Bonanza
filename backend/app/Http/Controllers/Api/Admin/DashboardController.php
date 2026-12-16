<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\ContentSnapshot;
use App\Models\Invitation;
use App\Models\MediaAsset;
use App\Models\Rsvp;
use App\Models\SiteSetting;
use App\Models\Theme;
use Illuminate\Http\JsonResponse;

class DashboardController extends Controller
{
    public function index(): JsonResponse
    {
        $site = SiteSetting::current();

        return response()->json([
            'data' => [
                'invitations' => Invitation::count(),
                'published' => Invitation::where('status', 'published')->count(),
                'drafts' => Invitation::where('status', 'draft')->count(),
                'rsvps' => Rsvp::count(),
                'attending' => Rsvp::where('attendance', 'attending')->count(),
                'pending' => Rsvp::where('status', 'pending')->count(),
                'media' => MediaAsset::count(),
                'themes' => Theme::where('status', 'published')->count(),
                'site_status' => $site->status,
                'recent_drafts' => Invitation::query()
                    ->where('status', 'draft')
                    ->latest()
                    ->limit(5)
                    ->get(['id', 'title', 'slug', 'updated_at']),
                'recent_publishes' => ContentSnapshot::query()
                    ->latest()
                    ->limit(5)
                    ->get(['id', 'surface', 'subject_id', 'label', 'created_at']),
            ],
            'message' => 'Dashboard stats',
        ]);
    }
}

