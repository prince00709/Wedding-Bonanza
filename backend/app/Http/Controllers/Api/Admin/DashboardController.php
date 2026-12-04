<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Invitation;
use App\Models\Rsvp;
use Illuminate\Http\JsonResponse;

class DashboardController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json([
            'data' => [
                'invitations' => Invitation::count(),
                'published' => Invitation::where('status', 'published')->count(),
                'rsvps' => Rsvp::count(),
                'attending' => Rsvp::where('attendance', 'attending')->count(),
                'pending' => Rsvp::where('status', 'pending')->count(),
            ],
            'message' => 'Dashboard stats',
        ]);
    }
}
