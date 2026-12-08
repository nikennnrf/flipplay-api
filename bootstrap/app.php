<?php

use App\Http\Middleware\CheckRole;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        // Nama pendek middleware role: ->middleware('role:creator')
        $middleware->alias([
            'role' => CheckRole::class,
        ]);

        // API tidak punya halaman login, jadi request tanpa token tidak di-redirect
        $middleware->redirectGuestsTo(fn (Request $request) => $request->is('api/*') ? null : '/');
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        // Semua error di /api/* selalu JSON (422 validasi, 401 belum login, dst.)
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request, Throwable $e) => $request->is('api/*') || $request->expectsJson()
        );

        // 401: belum login, token tidak valid, kedaluwarsa, atau sudah logout
        $exceptions->render(function (AuthenticationException $e, Request $request) {
            if ($request->is('api/*')) {
                return response()->json([
                    'message' => 'Unauthenticated. Silakan login dan kirim token Bearer yang valid.',
                ], 401);
            }

            return null;
        });

        // 404 dengan pesan yang jelas saat Route Model Binding tidak menemukan data
        $exceptions->render(function (NotFoundHttpException $e, Request $request) {
            if (! $request->is('api/*')) {
                return null;
            }

            $previous = $e->getPrevious();
            if ($previous instanceof ModelNotFoundException) {
                $model = class_basename($previous->getModel());
                $id = implode(', ', $previous->getIds());

                return response()->json(['message' => "{$model} dengan ID {$id} tidak ditemukan."], 404);
            }

            return response()->json(['message' => 'Endpoint tidak ditemukan.'], 404);
        });
    })->create();
