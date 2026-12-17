<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Customer;
use App\Models\User;
use App\Services\Media\MediaService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Legacy single-file upload used by the invitation studio (admin and customer).
 * Goes through the same validation and media library as the Media Library.
 */
class UploadController extends Controller
{
    public function store(Request $request, MediaService $media): JsonResponse
    {
        $request->validate([
            'file' => ['required', 'file', 'max:'.max(config('media.max_kb'))],
            'alt' => ['nullable', 'string', 'max:190'],
            'folder' => ['nullable', 'string', 'max:40'],
        ]);

        $user = $request->user();
        ['asset' => $asset] = $media->store($request->file('file'), [
            'alt' => $request->input('alt'),
            'folder' => $user instanceof Customer ? 'invitations' : $request->input('folder'),
            'uploaded_by' => $user instanceof User ? $user->id : null,
            'customer_id' => $user instanceof Customer ? $user->id : null,
        ]);

        return response()->json([
            'data' => [
                'path' => $asset->publicUrl(),
                'url' => $asset->publicUrl(),
                'id' => $asset->id,
                'asset' => $asset->toAdminArray(),
            ],
            'message' => 'File uploaded',
        ], 201);
    }
}
