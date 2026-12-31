<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreReviewRequest;
use App\Http\Requests\UpdateReviewRequest;
use App\Http\Resources\ReviewResource;
use App\Models\Media;
use App\Models\Review;
use Illuminate\Http\JsonResponse;

class ReviewController extends Controller
{
    /** GET /api/media/{media}/reviews (public): semua review suatu media + nama pemberi */
    public function index(Media $media)
    {
        $reviews = Review::where('media_id', $media->id)
            ->with('user')
            ->latest()
            ->get();

        return ReviewResource::collection($reviews)
            ->additional(['media' => ['id' => $media->id, 'title' => $media->title]]);
    }

    /** POST /api/reviews (protected): body { media_id, content } */
    public function store(StoreReviewRequest $request): JsonResponse
    {
        $review = new Review($request->validated());
        $review->user_id = auth('api')->id();   // identitas dari token, bukan dari request
        $review->save();

        return (new ReviewResource($review->load('user')))
            ->additional(['message' => 'Review berhasil ditambahkan.'])
            ->response()
            ->setStatusCode(201);
    }

    /** PATCH /api/reviews/{review} (protected, hanya pemilik) */
    public function update(UpdateReviewRequest $request, Review $review)
    {
        if ($denied = $this->denyIfNotOwner($review)) {
            return $denied;
        }

        $review->update(['content' => $request->validated('content')]);

        return (new ReviewResource($review->load('user')))
            ->additional(['message' => 'Review berhasil diperbarui.']);
    }

    /** DELETE /api/reviews/{review} (protected, hanya pemilik) */
    public function destroy(Review $review): JsonResponse
    {
        if ($denied = $this->denyIfNotOwner($review)) {
            return $denied;
        }

        $review->delete();

        return response()->json(['message' => 'Review berhasil dihapus.']);
    }

    /** Aturan bisnis 4: hanya pemilik review yang boleh mengubah/menghapus */
    private function denyIfNotOwner(Review $review): ?JsonResponse
    {
        if ($review->user_id !== (int) auth('api')->id()) {
            return response()->json(['message' => 'Kamu hanya dapat mengubah atau menghapus review milikmu sendiri.'], 403);
        }
        return null;
    }
}
