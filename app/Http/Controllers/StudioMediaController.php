<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreMediaRequest;
use App\Http\Requests\UpdateMediaRequest;
use App\Http\Resources\MediaResource;
use App\Models\Media;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Storage;

/**
 * Creator Studio: CRUD konten milik creator yang sedang login.
 * Route-nya dijaga middleware auth:api + role:creator (lihat routes/api.php).
 * Seorang creator hanya boleh melihat/mengubah/menghapus konten miliknya sendiri.
 */
class StudioMediaController extends Controller
{
    /**
     * GET /api/studio/media
     * Daftar konten milik creator yang login.
     */
    public function index(): AnonymousResourceCollection
    {
        $media = Media::query()
            ->where('creator_id', auth('api')->id())
            ->with('creator')
            ->withCount('users')
            ->latest()
            ->paginate(10);

        return MediaResource::collection($media);
    }

    /**
     * POST /api/studio/media  (form-data, field "thumbnail" opsional)
     */
    public function store(StoreMediaRequest $request): JsonResponse
    {
        $media = new Media($request->safe()->except('thumbnail'));
        $media->creator_id = auth('api')->id();   // pemilik = creator yang login

        if ($request->hasFile('thumbnail')) {
            // Disimpan di storage/app/public/thumbnails, bisa diakses lewat /storage/thumbnails/...
            $media->thumbnail_path = $request->file('thumbnail')->store('thumbnails', 'public');
        }

        $media->save();

        return (new MediaResource($media->load('creator')))
            ->additional(['message' => 'Konten berhasil ditambahkan ke Creator Studio.'])
            ->response()
            ->setStatusCode(201);
    }

    /**
     * GET /api/studio/media/{media}
     */
    public function show(Media $media): MediaResource|JsonResponse
    {
        if ($denied = $this->denyIfNotOwner($media)) {
            return $denied;
        }

        return new MediaResource($media->load(['creator', 'users'])->loadCount('users'));
    }

    /**
     * PATCH /api/studio/media/{media}
     * Ganti thumbnail: kirim POST form-data dengan _method=PATCH dan field "thumbnail".
     */
    public function update(UpdateMediaRequest $request, Media $media): MediaResource|JsonResponse
    {
        if ($denied = $this->denyIfNotOwner($media)) {
            return $denied;
        }

        $media->fill($request->safe()->except('thumbnail'));

        if ($request->hasFile('thumbnail')) {
            $this->deleteThumbnail($media);   // hapus file lama supaya storage tidak menumpuk
            $media->thumbnail_path = $request->file('thumbnail')->store('thumbnails', 'public');
        }

        $media->save();

        return (new MediaResource($media->fresh('creator')))
            ->additional(['message' => 'Konten berhasil diperbarui.']);
    }

    /**
     * DELETE /api/studio/media/{media}
     * Menghapus data, file thumbnail-nya, dan (lewat cascade) relasi koleksinya.
     */
    public function destroy(Media $media): JsonResponse
    {
        if ($denied = $this->denyIfNotOwner($media)) {
            return $denied;
        }

        $title = $media->title;
        $this->deleteThumbnail($media);
        $media->delete();

        return response()->json([
            'message' => "Konten '{$title}' berhasil dihapus.",
        ]);
    }

    /** 403 jika konten bukan milik creator yang login. */
    private function denyIfNotOwner(Media $media): ?JsonResponse
    {
        if ($media->creator_id !== (int) auth('api')->id()) {
            return response()->json([
                'message' => 'Konten ini bukan milik Anda.',
            ], 403);
        }

        return null;
    }

    private function deleteThumbnail(Media $media): void
    {
        if ($media->thumbnail_path) {
            Storage::disk('public')->delete($media->thumbnail_path);
        }
    }
}
