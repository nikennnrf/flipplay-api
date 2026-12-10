<?php

namespace App\Http\Middleware;

use App\Models\User;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Middleware otorisasi berbasis role (RBAC).
 * Pemakaian di route: ->middleware('role:creator') atau 'role:creator,user'.
 * Wajib dipasang SETELAH auth:api, karena butuh user yang sudah dikenali.
 */
class CheckRole
{
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $user = auth('api')->user();

        if (! $user instanceof User || ! $user->hasRole(...$roles)) {
            return response()->json([
                'message' => 'Akses ditolak. Fitur ini hanya untuk role: ' . implode(', ', $roles) . '.',
            ], 403);
        }

        return $next($request);
    }
}
