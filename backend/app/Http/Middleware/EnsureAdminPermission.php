<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureAdminPermission
{
    /** Role => permissions. super_admin implicitly has every permission. */
    public const ROLES = [
        'admin' => ['sales', 'customers', 'catalog', 'content', 'invitations', 'support', 'audit'],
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
            return ['sales', 'customers', 'catalog', 'content', 'invitations', 'support', 'audit', 'team'];
        }

        return self::ROLES[$role] ?? [];
    }

    /** Passes when the role holds any of the listed permissions (perm:content,catalog). */
    public function handle(Request $request, Closure $next, string ...$permissions): Response
    {
        $role = $request->user()?->role;
        foreach ($permissions as $permission) {
            if (self::can($role, $permission)) {
                return $next($request);
            }
        }

        return response()->json(['message' => 'You do not have permission to do that.'], 403);
    }
}
