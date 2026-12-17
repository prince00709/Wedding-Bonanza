<?php

namespace App\Http\Controllers\Api\Admin;

use App\Console\Commands\MediaSync;
use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\MediaAsset;
use App\Services\Media\MediaService;
use App\Services\Media\MediaUsage;
use App\Support\Admin\ListQuery;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class MediaController extends Controller
{
    public function __construct(private MediaService $media, private MediaUsage $usage) {}

    public function index(Request $request): JsonResponse
    {
        $query = $this->filtered($request);
        ListQuery::sort($query, $request, [
            'created_at' => 'created_at', 'name' => 'name', 'size' => 'size',
        ], 'created_at');

        return response()->json(ListQuery::paginate(
            $query->with('uploader:id,name'),
            $request,
            fn (MediaAsset $a) => $a->toAdminArray(),
            48,
            120,
        ));
    }

    public function stats(): JsonResponse
    {
        $byKind = MediaAsset::query()->selectRaw('kind, COUNT(*) c, COALESCE(SUM(size), 0) s')->groupBy('kind')->get();
        $bySource = MediaAsset::query()->selectRaw('source, COUNT(*) c, COALESCE(SUM(size), 0) s')->groupBy('source')->pluck('s', 'source');

        return response()->json(['data' => [
            'total' => (int) $byKind->sum('c'),
            'bytes' => (int) $byKind->sum('s'),
            'uploaded_bytes' => (int) ($bySource['upload'] ?? 0),
            'site_bytes' => (int) ($bySource['site'] ?? 0),
            'by_kind' => $byKind->map(fn ($r) => ['kind' => $r->kind, 'count' => (int) $r->c, 'bytes' => (int) $r->s])->values(),
            'this_month' => MediaAsset::query()->where('created_at', '>=', now()->startOfMonth())->count(),
            'folders' => MediaAsset::query()->whereNotNull('folder')->distinct()->orderBy('folder')->pluck('folder'),
        ]]);
    }

    public function show(int $id): JsonResponse
    {
        $asset = MediaAsset::with('uploader:id,name')->findOrFail($id);

        return response()->json(['data' => [...$asset->toAdminArray(), 'usages' => $this->usage->find($asset)]]);
    }

    public function store(Request $request): JsonResponse
    {
        $request->validate([
            'file' => ['required', 'file', 'max:'.max(config('media.max_kb'))],
            'alt' => ['nullable', 'string', 'max:190'],
            'folder' => ['nullable', 'string', 'max:40'],
            'tags' => ['nullable', 'array', 'max:20'],
            'tags.*' => ['string', 'max:40'],
            'theme_id' => ['nullable', 'integer', 'exists:themes,id'],
            'invitation_id' => ['nullable', 'integer', 'exists:invitations,id'],
        ]);

        ['asset' => $asset, 'duplicate' => $duplicate] = $this->media->store($request->file('file'), [
            ...$request->only(['alt', 'folder', 'tags', 'theme_id', 'invitation_id']),
            'uploaded_by' => $request->user()->id,
        ]);

        if (! $duplicate) {
            AuditLog::record($request->user()->id, 'media.upload', MediaAsset::class, $asset->id, ['path' => $asset->path], $request->ip());
        }

        return response()->json([
            'data' => [...$asset->load('uploader:id,name')->toAdminArray(), 'duplicate' => $duplicate],
            'message' => $duplicate ? 'This file is already in the library, so the existing copy was selected.' : 'Media uploaded',
        ], $duplicate ? 200 : 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $asset = MediaAsset::findOrFail($id);
        $validated = $request->validate([
            'name' => ['sometimes', 'string', 'min:1', 'max:120'],
            'alt' => ['nullable', 'string', 'max:190'],
            'folder' => ['nullable', 'string', 'max:40'],
            'tags' => ['nullable', 'array', 'max:20'],
            'tags.*' => ['string', 'max:40'],
            'cdn_url' => ['nullable', 'url:https', 'max:500'],
        ]);
        if (isset($validated['name'])) {
            $validated['name'] = $this->media->displayName($validated['name'].'.x') ?: $asset->name;
        }
        if (array_key_exists('folder', $validated)) {
            $validated['folder'] = $asset->isSiteAsset() ? $asset->folder : $this->media->folder($validated['folder']);
        }
        $asset->update($validated);
        AuditLog::record($request->user()->id, 'media.update', MediaAsset::class, $asset->id, array_keys($validated), $request->ip());

        return response()->json(['data' => $asset->fresh('uploader')->toAdminArray(), 'message' => 'Media updated']);
    }

    public function replace(Request $request, int $id): JsonResponse
    {
        $asset = MediaAsset::findOrFail($id);
        $request->validate(['file' => ['required', 'file', 'max:'.max(config('media.max_kb'))]]);
        $usages = $this->usage->find($asset);
        $asset = $this->media->replace($asset, $request->file('file'));
        AuditLog::record($request->user()->id, 'media.replace', MediaAsset::class, $asset->id, null, $request->ip());

        return response()->json([
            'data' => $asset->toAdminArray(),
            'message' => $usages
                ? 'File replaced. It has a new URL, so re-select it on the '.count($usages).' '.Str::plural('page', count($usages)).' that used the old one.'
                : 'File replaced',
        ]);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $asset = MediaAsset::findOrFail($id);
        if ($blocked = $this->blocker($asset)) {
            return response()->json($blocked, 409);
        }
        $this->media->delete($asset);
        AuditLog::record($request->user()->id, 'media.delete', MediaAsset::class, $id, ['path' => $asset->path], $request->ip());

        return response()->json(['data' => null, 'message' => 'Media deleted']);
    }

    public function bulk(Request $request): JsonResponse
    {
        $data = $request->validate([
            'ids' => ['required', 'array', 'min:1', 'max:200'],
            'ids.*' => ['integer'],
            'action' => ['required', 'in:delete,move,tag'],
            'folder' => ['required_if:action,move', 'nullable', 'string', 'max:40'],
            'tag' => ['required_if:action,tag', 'nullable', 'string', 'max:40'],
        ]);
        $done = 0;
        $skipped = [];
        foreach (MediaAsset::query()->whereIn('id', $data['ids'])->get() as $asset) {
            if ($data['action'] === 'delete') {
                if ($blocked = $this->blocker($asset)) {
                    $skipped[] = ['id' => $asset->id, 'name' => $asset->name, 'reason' => $blocked['message']];

                    continue;
                }
                $this->media->delete($asset);
            } elseif ($data['action'] === 'move') {
                if ($asset->isSiteAsset()) {
                    $skipped[] = ['id' => $asset->id, 'name' => $asset->name, 'reason' => 'Site assets keep their folder.'];

                    continue;
                }
                $asset->update(['folder' => $this->media->folder($data['folder'])]);
            } else {
                $asset->update(['tags' => array_values(array_unique([...($asset->tags ?? []), Str::lower(trim($data['tag']))]))]);
            }
            $done++;
        }
        AuditLog::record($request->user()->id, 'media.bulk_'.$data['action'], MediaAsset::class, null, ['ids' => $data['ids'], 'done' => $done], $request->ip());

        return response()->json([
            'data' => ['done' => $done, 'skipped' => $skipped],
            'message' => $done.' '.Str::plural('file', $done).' updated'.($skipped ? ', '.count($skipped).' skipped' : ''),
        ]);
    }

    public function download(int $id): BinaryFileResponse|JsonResponse
    {
        $asset = MediaAsset::findOrFail($id);
        $path = $this->media->absolutePath($asset);
        if (! $path) {
            return response()->json(['message' => 'The original file is missing from storage.'], 404);
        }
        $name = Str::slug($asset->name ?: pathinfo($asset->path, PATHINFO_FILENAME)).'.'.$asset->extension();

        return response()->download($path, $name, ['Content-Type' => $asset->mime ?: 'application/octet-stream']);
    }

    public function sync(Request $request): JsonResponse
    {
        $result = DB::transaction(fn () => MediaSync::scan($this->media));
        AuditLog::record($request->user()->id, 'media.sync', MediaAsset::class, null, $result, $request->ip());

        return response()->json(['data' => $result, 'message' => $result['added'] ? "Found {$result['added']} new files." : 'The library is up to date.']);
    }

    private function blocker(MediaAsset $asset): ?array
    {
        if ($asset->isSiteAsset()) {
            return ['message' => 'This image ships with the website build and cannot be deleted here.', 'usages' => []];
        }
        $usages = $this->usage->find($asset);
        if ($usages) {
            return [
                'message' => 'This file is used in '.count($usages).' '.Str::plural('place', count($usages)).'. Replace it there first.',
                'usages' => $usages,
            ];
        }

        return null;
    }

    private function filtered(Request $request): Builder
    {
        $q = MediaAsset::query();
        if ($search = trim($request->string('q')->toString())) {
            $like = ListQuery::like($search);
            $q->where(fn ($w) => $w->where('name', 'like', $like)->orWhere('original_name', 'like', $like)
                ->orWhere('path', 'like', $like)->orWhere('alt', 'like', $like));
        }
        if ($kind = $request->string('kind')->toString()) {
            $q->whereIn('kind', explode(',', $kind));
        }
        if ($format = $request->string('format')->toString()) {
            $q->where('path', 'like', '%.'.addcslashes(strtolower($format), '%_\\'));
        }
        if ($folder = $request->string('folder')->toString()) {
            $q->where('folder', $folder);
        }
        if ($source = $request->string('source')->toString()) {
            $q->where('source', $source);
        }
        if ($tag = $request->string('tag')->toString()) {
            $q->whereJsonContains('tags', $tag);
        }
        if ($invitationId = $request->integer('invitation_id')) {
            $q->where('invitation_id', $invitationId);
        }
        ListQuery::dateRange($q, $request, 'created_at');

        return $q;
    }
}
