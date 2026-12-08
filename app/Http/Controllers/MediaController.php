<?php

namespace App\Http\Controllers;

use App\Http\Resources\MediaResource;
use App\Models\Media;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

/**
 * Katalog media yang bisa dilihat siapa saja (public route).
 * Sejak Modul 5, tambah/ubah/hapus media pindah ke Creator Studio (StudioMediaController).
 */
class MediaController extends Controller
{
    /**
     * GET /api/media
     * Query opsional: ?search=frieren&type=TV&genre=Drama&per_page=10
     */
    public function index(Request $request): AnonymousResourceCollection
    {
        $perPage = min(max($request->integer('per_page', 10), 1), 50);

        $media = Media::query()
            ->with('creator')
            ->search($request->query('search'))
            ->ofType($request->query('type'))
            ->hasGenre($request->query('genre'))
            ->withCount('users')
            ->orderBy('title')
            ->paginate($perPage)
            ->withQueryString();

        return MediaResource::collection($media);
    }

    /**
     * GET /api/media/{media}
     * Detail media beserta creator dan pengguna yang mengoleksinya.
     */
    public function show(Media $media): MediaResource
    {
        $media->load(['creator', 'users'])->loadCount('users');

        return new MediaResource($media);
    }
}
