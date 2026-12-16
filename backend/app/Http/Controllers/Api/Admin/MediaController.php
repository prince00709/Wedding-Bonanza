<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\MediaAsset;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class MediaController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = MediaAsset::query()->latest();

        if ($folder = $request->string('folder')->toString()) {
            $query->where('folder', $folder);
        }
        if ($tag = $request->string('tag')->toString()) {
            $query->whereJsonContains('tags', $tag);
        }
        if ($invitationId = $request->integer('invitation_id')) {
            $query->where('invitation_id', $invitationId);
        }

        return response()->json([
            'data' => $query->paginate(48),
            'message' => 'Media library',
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $request->validate([
            'file' => ['required', 'file', 'max:10240', 'mimes:jpg,jpeg,png,webp,gif,mp3,wav,ogg,mp4'],
            'alt' => ['nullable', 'string', 'max:190'],
            'folder' => ['nullable', 'string', 'max:120'],
            'tags' => ['nullable', 'array'],
            'theme_id' => ['nullable', 'integer', 'exists:themes,id'],
            'invitation_id' => ['nullable', 'integer', 'exists:invitations,id'],
        ]);

        $file = $request->file('file');
        $folder = $request->input('folder', 'uploads');
        $path = $file->store($folder, 'public');
        $url = url(Storage::disk('public')->url($path));

        $width = null;
        $height = null;
        if (str_starts_with((string) $file->getMimeType(), 'image/')) {
            $size = @getimagesize($file->getRealPath());
            if ($size) {
                [$width, $height] = $size;
            }
        }

        $asset = MediaAsset::create([
            'path' => $path,
            'url' => $url,
            'disk' => 'public',
            'mime' => $file->getMimeType(),
            'size' => $file->getSize(),
            'width' => $width,
            'height' => $height,
            'alt' => $request->input('alt'),
            'folder' => $folder,
            'tags' => $request->input('tags', []),
            'theme_id' => $request->input('theme_id'),
            'invitation_id' => $request->input('invitation_id'),
            'uploaded_by' => $request->user()?->id,
        ]);

        AuditLog::record($request->user()?->id, 'media.upload', MediaAsset::class, $asset->id, [
            'path' => $path,
        ], $request->ip());

        return response()->json([
            'data' => $asset,
            'message' => 'Media uploaded',
        ], 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $asset = MediaAsset::findOrFail($id);
        $validated = $request->validate([
            'alt' => ['nullable', 'string', 'max:190'],
            'folder' => ['nullable', 'string', 'max:120'],
            'tags' => ['nullable', 'array'],
            'cdn_url' => ['nullable', 'string', 'max:500'],
        ]);
        $asset->update($validated);

        return response()->json([
            'data' => $asset->fresh(),
            'message' => 'Media updated',
        ]);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $asset = MediaAsset::findOrFail($id);
        Storage::disk($asset->disk)->delete($asset->path);
        $asset->delete();

        AuditLog::record($request->user()?->id, 'media.delete', MediaAsset::class, $id, null, $request->ip());

        return response()->json([
            'data' => null,
            'message' => 'Media deleted',
        ]);
    }

    public function replace(Request $request, int $id): JsonResponse
    {
        $asset = MediaAsset::findOrFail($id);
        $request->validate([
            'file' => ['required', 'file', 'max:10240', 'mimes:jpg,jpeg,png,webp,gif,mp3,wav,ogg,mp4'],
        ]);

        $file = $request->file('file');
        Storage::disk($asset->disk)->delete($asset->path);
        $path = $file->store($asset->folder ?: 'uploads', 'public');
        $url = url(Storage::disk('public')->url($path));

        $width = $asset->width;
        $height = $asset->height;
        if (str_starts_with((string) $file->getMimeType(), 'image/')) {
            $size = @getimagesize($file->getRealPath());
            if ($size) {
                [$width, $height] = $size;
            }
        }

        $asset->update([
            'path' => $path,
            'url' => $url,
            'mime' => $file->getMimeType(),
            'size' => $file->getSize(),
            'width' => $width,
            'height' => $height,
        ]);

        AuditLog::record($request->user()?->id, 'media.replace', MediaAsset::class, $asset->id, null, $request->ip());

        return response()->json([
            'data' => $asset->fresh(),
            'message' => 'Media replaced',
        ]);
    }
}
