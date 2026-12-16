<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\MediaAsset;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class UploadController extends Controller
{
    public function store(Request $request): JsonResponse
    {
        $request->validate([
            'file' => ['required', 'file', 'max:10240', 'mimes:jpg,jpeg,png,webp,gif,mp3,wav,ogg,mp4'],
            'alt' => ['nullable', 'string', 'max:190'],
            'folder' => ['nullable', 'string', 'max:120'],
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
            'uploaded_by' => $request->user()?->id,
        ]);

        return response()->json([
            'data' => [
                'path' => $path,
                'url' => $url,
                'id' => $asset->id,
                'asset' => $asset,
            ],
            'message' => 'File uploaded',
        ], 201);
    }
}
