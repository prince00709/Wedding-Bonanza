<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Support\Admin\ListQuery;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AuditLogController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = AuditLog::query()->with('user:id,name,email')->latest('id');

        if ($action = $request->string('action')->toString()) {
            $query->where('action', 'like', addcslashes($action, '%_\\').'%');
        }
        if ($request->filled('user_id')) {
            $query->where('user_id', (int) $request->input('user_id'));
        }
        ListQuery::dateRange($query, $request, 'created_at');

        return response()->json(ListQuery::paginate($query, $request, fn (AuditLog $l) => [
            'id' => $l->id,
            'action' => $l->action,
            'subject_type' => $l->subject_type ? class_basename($l->subject_type) : null,
            'subject_id' => $l->subject_id,
            'meta' => $l->meta,
            'ip' => $l->ip,
            'user' => $l->user ? ['id' => $l->user->id, 'name' => $l->user->name, 'email' => $l->user->email] : null,
            'created_at' => $l->created_at?->toIso8601String(),
        ], 40));
    }
}
