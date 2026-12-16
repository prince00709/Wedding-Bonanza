<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureAdminPermission
{
    /** Role => permissions. super_admin implicitly has every permission. */
    public const ROLES = [
        'admin' => ['sales', 'customers', 'catalog', 'content', 'invitations', 'support'],
        'sales' => ['sales', 'customers', 'support'],
        'editor' => ['catalog', 'content', 'invitations'],
        'support' => ['customers', 'support', 'invitations'],
    ];

    public static function can(?string $role, string $permission): bool
    {
        return $role === 'super_admin' || in_array($permission, self::ROLES[$role] ?? [], true);
    }

    public static function permissionsFor(?string $role): array
    {
        if ($role === 'super_admin') {
            return ['sales', 'customers', 'catalog', 'content', 'invitations', 'support', 'team'];
        }

        return self::ROLES[$role] ?? [];
    }

    public function handle(Request $request, Closure $next, string $permission): Response
    {
        if (! self::can($request->user()?->role, $permission)) {
            return response()->json(['message' => 'You do not have permission to do that.'], 403);
        }

        return $next($request);
    }
}
