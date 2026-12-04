<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class UploadController extends Controller
{
    public function store(Request $request): JsonResponse
    {
        $request->validate([
            'file' => ['required', 'file', 'max:10240', 'mimes:jpg,jpeg,png,webp,gif,mp3,wav,ogg,mp4'],
        ]);

        $path = $request->file('file')->store('uploads', 'public');
        $url = Storage::disk('public')->url($path);

        return response()->json([
            'data' => [
                'path' => $path,
                'url' => url($url),
            ],
            'message' => 'File uploaded',
        ], 201);
    }
}
