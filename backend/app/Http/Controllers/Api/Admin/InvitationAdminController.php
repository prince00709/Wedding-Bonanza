<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\ContentSnapshot;
use App\Models\Customer;
use App\Models\Invitation;
use App\Models\Order;
use App\Models\Theme;
use App\Models\ThemeSetting;
use App\Services\Commerce\FulfillmentService;
use App\Services\Export\Exporter;
use App\Support\Admin\ListQuery;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\Response;

class InvitationAdminController extends Controller
{
    private const SORTS = [
        'created_at' => 'invitations.created_at',
        'title' => 'invitations.title',
        'wedding_date' => 'invitations.wedding_date',
        'published_at' => 'invitations.published_at',
        'status' => 'invitations.status',
        'id' => 'invitations.id',
    ];

    public function index(Request $request): JsonResponse
    {
        $query = $this->filtered($request);
        ListQuery::sort($query, $request, self::SORTS, 'created_at');

        $counts = $this->filtered($request, withStatus: false, light: true)
            ->selectRaw('invitations.status, COUNT(*) as c')->groupBy('invitations.status')->pluck('c', 'status');

        return response()->json([
            ...ListQuery::paginate($query, $request, fn (Invitation $i) => $this->row($i), 20, 100, [
                'counts' => ['all' => (int) $counts->sum(), ...$counts->map(fn ($c) => (int) $c)->all()],
            ]),
            'message' => 'Invitations list',
        ]);
    }

    public function export(Request $request, Exporter $exporter): Response
    {
        $query = $this->filtered($request);
        if ($ids = ListQuery::ids($request)) {
            $query->whereIn('invitations.id', $ids);
        }
        ListQuery::sort($query, $request, self::SORTS, 'created_at');
        AuditLog::record($request->user()->id, 'invitation.export', null, null, ['format' => $request->input('format'), 'ids' => count($ids)], $request->ip());

        return $exporter->download((string) $request->input('format', 'xlsx'), 'Invitations', [
            'id' => ['ID', 'number'],
            'title' => ['Title'],
            'slug' => ['Link'],
            'status' => ['Status'],
            'lifecycle' => ['Lifecycle'],
            'theme' => ['Theme'],
            'customer' => ['Customer'],
            'email' => ['Customer email'],
            'order' => ['Order'],
            'wedding_date' => ['Wedding date', 'date'],
            'rsvps' => ['RSVPs', 'number'],
            'created_at' => ['Created', 'datetime'],
            'published_at' => ['Published', 'datetime'],
        ], $query, fn (Invitation $i) => [
            'id' => $i->id,
            'title' => $i->title,
            'slug' => '/invite/'.$i->slug,
            'status' => ucfirst($i->status),
            'lifecycle' => $i->lifecycle,
            'theme' => $i->catalogTheme?->name,
            'customer' => $i->customer?->name,
            'email' => $i->customer?->email,
            'order' => $i->order?->number,
            'wedding_date' => $i->wedding_date,
            'rsvps' => $i->rsvps_count,
            'created_at' => $i->created_at,
            'published_at' => $i->published_at,
        ], $this->filterSummary($request));
    }

    public function duplicate(Request $request, int $id, FulfillmentService $fulfillment): JsonResponse
    {
        $source = Invitation::findOrFail($id);

        $copy = DB::transaction(function () use ($source, $fulfillment, $request) {
            $copy = $source->replicate([
                'uuid', 'slug', 'preview_token', 'preview_token_expires_at', 'order_id', 'customer_id',
                'published_at', 'expires_at', 'lifecycle', 'slug_changes',
            ]);
            $copy->fill([
                'title' => Str::limit('Copy of '.$source->title, 190, ''),
                'slug' => Str::slug(Str::limit($source->title, 60, '')).'-copy-'.Str::lower(Str::random(5)),
                'status' => 'draft',
                'slug_changes' => 0,
            ]);
            $copy->save();
            $fulfillment->copyContent($source, $copy, true);
            if (! $copy->theme()->exists()) {
                ThemeSetting::create(['invitation_id' => $copy->id]);
            }
            $copy->ensureDefaultSections();
            AuditLog::record($request->user()->id, 'invitation.duplicate', Invitation::class, $copy->id, ['source_id' => $source->id], $request->ip());

            return $copy;
        });

        return response()->json(['data' => $this->row($copy->fresh(['catalogTheme', 'customer', 'order'])->loadCount('rsvps')), 'message' => 'Invitation duplicated as a draft'], 201);
    }

    public function bulk(Request $request): JsonResponse
    {
        $data = $request->validate([
            'ids' => ['required', 'array', 'min:1', 'max:200'],
            'ids.*' => ['integer'],
            'action' => ['required', 'in:publish,draft,archive,delete'],
        ]);
        $items = Invitation::query()->whereIn('id', $data['ids'])->with('order')->get();
        $done = 0;
        $skipped = [];

        foreach ($items as $inv) {
            if ($data['action'] === 'delete') {
                if ($reason = $this->deleteBlocker($inv)) {
                    $skipped[] = ['id' => $inv->id, 'title' => $inv->title, 'reason' => $reason];

                    continue;
                }
                $inv->delete();
            } elseif ($data['action'] === 'publish') {
                $this->publishSnapshot($inv, $request);
            } else {
                $inv->update(['status' => $data['action'] === 'archive' ? 'archived' : 'draft']);
            }
            $done++;
        }
        AuditLog::record($request->user()->id, 'invitation.bulk_'.$data['action'], Invitation::class, null, ['ids' => $data['ids'], 'done' => $done, 'skipped' => count($skipped)], $request->ip());

        return response()->json([
            'data' => ['done' => $done, 'skipped' => $skipped],
            'message' => $done.' '.Str::plural('invitation', $done).' updated'.($skipped ? ', '.count($skipped).' skipped' : ''),
        ]);
    }

    public function setStatus(Request $request, int $id): JsonResponse
    {
        $data = $request->validate(['status' => ['required', 'in:published,draft,archived']]);
        $inv = Invitation::findOrFail($id);
        if ($data['status'] === 'published') {
            $this->publishSnapshot($inv, $request);
        } else {
            $inv->update(['status' => $data['status']]);
            AuditLog::record($request->user()->id, 'invitation.status_'.$data['status'], Invitation::class, $inv->id, null, $request->ip());
        }

        return response()->json(['data' => $this->row($inv->fresh(['catalogTheme', 'customer', 'order'])->loadCount('rsvps')), 'message' => 'Status updated']);
    }

    private function publishSnapshot(Invitation $inv, Request $request): void
    {
        $inv->ensureDefaultSections();
        ContentSnapshot::create([
            'surface' => 'invitation',
            'subject_id' => $inv->id,
            'payload' => $inv->buildPublishPayload(),
            'label' => 'Publish '.now()->toDateTimeString(),
            'created_by' => $request->user()?->id,
        ]);
        $inv->update(['status' => 'published', 'is_active' => true, 'published_at' => $inv->published_at ?? now()]);
        AuditLog::record($request->user()?->id, 'invitation.publish', Invitation::class, $inv->id, null, $request->ip());
    }

    private function deleteBlocker(Invitation $inv): ?string
    {
        if ($inv->order_id && $inv->order && in_array($inv->order->status, [Order::PAID, Order::FULFILLED], true)) {
            return 'Belongs to paid order '.$inv->order->number.'. Archive it instead.';
        }
        if (Theme::query()->where('demo_invitation_id', $inv->id)->exists()) {
            return 'Used as a design demo.';
        }

        return null;
    }

    private function filtered(Request $request, bool $withStatus = true, bool $light = false): Builder
    {
        $q = Invitation::query();
        if (! $light) {
            $q->with(['catalogTheme:id,name,slug', 'customer:id,name,email', 'order:id,number,status'])->withCount('rsvps');
        }

        if ($search = trim($request->string('q')->toString())) {
            $like = ListQuery::like($search);
            $q->where(function ($w) use ($search, $like) {
                $w->where('invitations.title', 'like', $like)->orWhere('invitations.slug', 'like', $like)
                    ->orWhereHas('customer', fn ($c) => $c->where('name', 'like', $like)->orWhere('email', 'like', $like));
                if (ctype_digit($search)) {
                    $w->orWhere('invitations.id', (int) $search);
                }
            });
        }
        if ($withStatus && ($status = $request->string('status')->toString())) {
            $q->where('invitations.status', $status);
        }
        if ($lifecycle = $request->string('lifecycle')->toString()) {
            $q->where('invitations.lifecycle', $lifecycle);
        }
        if ($request->filled('theme_id')) {
            $q->where('invitations.theme_id', (int) $request->input('theme_id'));
        }
        if ($request->filled('customer_id')) {
            $q->where('invitations.customer_id', (int) $request->input('customer_id'));
        }
        if ($request->input('owner') === 'customer') {
            $q->whereNotNull('invitations.customer_id');
        } elseif ($request->input('owner') === 'studio') {
            $q->whereNull('invitations.customer_id');
        }
        ListQuery::dateRange($q, $request, 'invitations.created_at');
        ListQuery::dateRange($q, $request, 'invitations.published_at', 'published_');

        return $q;
    }

    private function filterSummary(Request $request): array
    {
        $out = [];
        foreach (['q' => 'Search', 'status' => 'Status', 'lifecycle' => 'Lifecycle', 'from' => 'Created from', 'to' => 'Created to', 'published_from' => 'Published from', 'published_to' => 'Published to'] as $k => $label) {
            if ($request->filled($k)) {
                $out[] = $label.': '.$request->input($k);
            }
        }
        if ($request->filled('theme_id')) {
            $out[] = 'Theme: '.(Theme::find((int) $request->input('theme_id'))?->name ?? '#'.$request->input('theme_id'));
        }

        return $out;
    }

    private function row(Invitation $i): array
    {
        return [
            'id' => $i->id,
            'title' => $i->title,
            'slug' => $i->slug,
            'status' => $i->status,
            'lifecycle' => $i->lifecycle,
            'is_active' => (bool) $i->is_active,
            'wedding_date' => $i->wedding_date?->format('Y-m-d'),
            'cover_image' => $i->cover_image,
            'theme' => $i->catalogTheme ? ['id' => $i->catalogTheme->id, 'name' => $i->catalogTheme->name, 'slug' => $i->catalogTheme->slug] : null,
            'customer' => $i->customer ? ['id' => $i->customer->id, 'name' => $i->customer->name, 'email' => $i->customer->email] : null,
            'order' => $i->order ? ['id' => $i->order->id, 'number' => $i->order->number, 'status' => $i->order->status] : null,
            'rsvps_count' => (int) ($i->rsvps_count ?? 0),
            'created_at' => $i->created_at?->toIso8601String(),
            'updated_at' => $i->updated_at?->toIso8601String(),
            'published_at' => $i->published_at?->toIso8601String(),
        ];
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'title' => ['required', 'string', 'max:190'],
            'slug' => ['nullable', 'string', 'max:190', 'unique:invitations,slug'],
            'status' => ['nullable', 'in:draft,published,archived'],
            'wedding_date' => ['nullable', 'date'],
            'wedding_time' => ['nullable', 'date_format:H:i'],
            'invitation_message' => ['nullable', 'string'],
            'closing_message' => ['nullable', 'string'],
            'cover_image' => ['nullable', 'string'],
            'music_url' => ['nullable', 'string'],
            'music_enabled' => ['nullable', 'boolean'],
            'primary_color' => ['nullable', 'string', 'max:20'],
            'accent_color' => ['nullable', 'string', 'max:20'],
            'is_active' => ['nullable', 'boolean'],
            'theme_id' => ['nullable', 'integer', 'exists:themes,id'],
        ]);

        $validated['slug'] = $validated['slug'] ?? Str::slug($validated['title']).'-'.Str::random(4);
        $validated['status'] = $validated['status'] ?? 'draft';
        $validated['theme_id'] = $validated['theme_id']
            ?? Theme::query()->where('slug', 'royal')->value('id');

        $invitation = Invitation::create($validated);
        ThemeSetting::create(['invitation_id' => $invitation->id]);
        $invitation->ensureDefaultSections();

        return response()->json([
            'data' => $invitation->load(['couple', 'theme', 'catalogTheme', 'sections', 'themeOverride']),
            'message' => 'Invitation created',
        ], 201);
    }

    public function show(int $id): JsonResponse
    {
        $invitation = Invitation::with([
            'couple', 'family', 'events', 'venues', 'gallery', 'contacts', 'theme', 'rsvps',
            'catalogTheme', 'sections', 'themeOverride',
        ])->findOrFail($id);
        $invitation->ensureDefaultSections();
        $invitation->load('sections');

        return response()->json([
            'data' => $invitation,
            'message' => 'Invitation detail',
        ]);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $invitation = Invitation::findOrFail($id);

        $validated = $request->validate([
            'title' => ['sometimes', 'string', 'max:190'],
            'slug' => ['sometimes', 'string', 'max:190', 'unique:invitations,slug,'.$invitation->id],
            'status' => ['sometimes', 'in:draft,published,archived'],
            'wedding_date' => ['nullable', 'date'],
            'wedding_time' => ['nullable', 'date_format:H:i'],
            'invitation_message' => ['nullable', 'string'],
            'closing_message' => ['nullable', 'string'],
            'cover_image' => ['nullable', 'string'],
            'music_url' => ['nullable', 'string'],
            'music_enabled' => ['nullable', 'boolean'],
            'primary_color' => ['nullable', 'string', 'max:20'],
            'accent_color' => ['nullable', 'string', 'max:20'],
            'is_active' => ['nullable', 'boolean'],
            'theme_id' => ['nullable', 'integer', 'exists:themes,id'],
        ]);

        if (array_key_exists('music_enabled', $validated)) {
            $validated['music_enabled'] = filter_var($validated['music_enabled'], FILTER_VALIDATE_BOOLEAN);
        }
        if (array_key_exists('is_active', $validated)) {
            $validated['is_active'] = filter_var($validated['is_active'], FILTER_VALIDATE_BOOLEAN);
        }

        $invitation->update($validated);

        return response()->json([
            'data' => $invitation->fresh(['couple', 'theme', 'catalogTheme', 'sections', 'themeOverride']),
            'message' => 'Invitation updated',
        ]);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $invitation = Invitation::with('order')->findOrFail($id);
        if ($reason = $this->deleteBlocker($invitation)) {
            return response()->json(['message' => $reason], 422);
        }
        $invitation->delete();
        AuditLog::record($request->user()?->id, 'invitation.delete', Invitation::class, $id, ['title' => $invitation->title], $request->ip());

        return response()->json([
            'data' => null,
            'message' => 'Invitation deleted',
        ]);
    }

    public function updateCouple(Request $request, int $id): JsonResponse
    {
        $invitation = Invitation::findOrFail($id);

        $validated = $request->validate([
            'bride_first_name' => ['nullable', 'string', 'max:120'],
            'bride_last_name' => ['nullable', 'string', 'max:120'],
            'bride_full_name' => ['required', 'string', 'max:190'],
            'bride_bio' => ['nullable', 'string'],
            'bride_photo' => ['nullable', 'string'],
            'groom_first_name' => ['nullable', 'string', 'max:120'],
            'groom_last_name' => ['nullable', 'string', 'max:120'],
            'groom_full_name' => ['required', 'string', 'max:190'],
            'groom_bio' => ['nullable', 'string'],
            'groom_photo' => ['nullable', 'string'],
            'couple_story' => ['nullable', 'string'],
        ]);

        $couple = $invitation->couple()->updateOrCreate(
            ['invitation_id' => $invitation->id],
            $validated
        );

        return response()->json([
            'data' => $couple,
            'message' => 'Couple details saved',
        ]);
    }

    public function updateTheme(Request $request, int $id): JsonResponse
    {
        $invitation = Invitation::findOrFail($id);

        $validated = $request->validate([
            'ring_instruction_text' => ['nullable', 'string', 'max:255'],
            'card_headline' => ['nullable', 'string', 'max:255'],
            'hall_ambiance' => ['nullable', 'string', 'max:50'],
            'particle_intensity' => ['nullable', 'numeric', 'min:0', 'max:2'],
            'enable_audio' => ['nullable', 'boolean'],
            'custom_css' => ['nullable', 'string'],
        ]);
        if ($request->attributes->get('customer') instanceof Customer) {
            unset($validated['custom_css']);
        }

        $theme = $invitation->theme()->updateOrCreate(
            ['invitation_id' => $invitation->id],
            $validated
        );

        return response()->json([
            'data' => $theme,
            'message' => 'Theme saved',
        ]);
    }

    public function rsvps(int $id): JsonResponse
    {
        $invitation = Invitation::findOrFail($id);

        return response()->json([
            'data' => $invitation->rsvps,
            'message' => 'RSVP list',
        ]);
    }
}
