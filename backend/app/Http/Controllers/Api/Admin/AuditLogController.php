<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AuditLogController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = AuditLog::query()->with('user:id,name,email')->latest();

        if ($action = $request->string('action')->toString()) {
            $query->where('action', 'like', $action.'%');
        }

        return response()->json([
            'data' => $query->paginate(40),
            'message' => 'Audit log',
        ]);
    }
}
