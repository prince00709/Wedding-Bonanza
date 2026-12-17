<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\ContentSnapshot;
use App\Models\Customer;
use App\Models\Invitation;
use App\Models\InvitationSection;
use App\Models\InvitationThemeOverride;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class PublishController extends Controller
{
    public function previewToken(Request $request, int $id): JsonResponse
    {
        $invitation = Invitation::findOrFail($id);
        $token = $invitation->issuePreviewToken(max(5, min(1440, (int) $request->input('minutes', 60))));

        return response()->json([
            'data' => [
                'token' => $token,
                'expires_at' => $invitation->preview_token_expires_at,
                'url' => '/invite/'.$invitation->slug.'?preview=1&token='.$token,
            ],
            'message' => 'Preview token issued',
        ]);
    }

    public function publish(Request $request, int $id): JsonResponse
    {
        $invitation = Invitation::findOrFail($id);
        $invitation->ensureDefaultSections();
        $payload = $invitation->buildPublishPayload();

        $snapshot = ContentSnapshot::create([
            'surface' => 'invitation',
            'subject_id' => $invitation->id,
            'payload' => $payload,
            'label' => Str::limit(trim((string) $request->input('label')), 120, '') ?: 'Published '.now()->format('j M Y, H:i'),
            'created_by' => $request->user()?->id,
        ]);

        $invitation->update(['status' => 'published', 'is_active' => true]);
        AuditLog::record($request->user()?->id, 'invitation.publish', Invitation::class, $invitation->id, [
            'snapshot_id' => $snapshot->id,
        ], $request->ip());

        return response()->json([
            'data' => [
                'invitation' => $invitation->fresh(['catalogTheme', 'sections', 'themeOverride']),
                'snapshot' => $snapshot,
            ],
            'message' => 'Invitation published',
        ]);
    }

    public function snapshots(int $id): JsonResponse
    {
        $items = ContentSnapshot::query()
            ->where('surface', 'invitation')
            ->where('subject_id', $id)
            ->with('author:id,name')
            ->latest('id')
            ->limit(30)
            ->get(['id', 'label', 'created_at', 'created_by'])
            ->map(fn (ContentSnapshot $s) => [
                'id' => $s->id,
                'label' => $s->label,
                'created_at' => $s->created_at?->toIso8601String(),
                'author' => $s->author?->name,
            ]);

        return response()->json([
            'data' => $items,
            'message' => 'Publish history',
        ]);
    }

    public function rollback(Request $request, int $id): JsonResponse
    {
        $invitation = Invitation::findOrFail($id);
        $validated = $request->validate([
            'snapshot_id' => ['required', 'integer', 'exists:content_snapshots,id'],
            'republish' => ['nullable', 'boolean'],
        ]);

        $snapshot = ContentSnapshot::query()
            ->where('surface', 'invitation')
            ->where('subject_id', $invitation->id)
            ->findOrFail($validated['snapshot_id']);

        $payload = $snapshot->payload;
        $inviteData = $payload['invitation'] ?? [];
        $customer = $request->attributes->get('customer');
        $byCustomer = $customer instanceof Customer;

        $restorable = ['title', 'wedding_date', 'wedding_time', 'invitation_message',
            'closing_message', 'cover_image', 'music_url', 'music_enabled',
            'primary_color', 'accent_color', 'theme_overrides', 'meta'];
        if (! $byCustomer) {
            array_push($restorable, 'slug', 'theme_id');
        }
        $invitation->update(collect($inviteData)->only($restorable)->all());

        if (! empty($payload['theme_overrides'])) {
            InvitationThemeOverride::updateOrCreate(
                ['invitation_id' => $invitation->id],
                [
                    'tokens' => $payload['theme_overrides']['tokens'] ?? null,
                    'section_style' => $payload['theme_overrides']['section_style'] ?? null,
                    'custom_css' => $payload['theme_overrides']['custom_css'] ?? null,
                ]
            );
        }

        InvitationSection::query()->where('invitation_id', $invitation->id)->delete();
        foreach ($payload['sections'] ?? [] as $index => $row) {
            InvitationSection::create([
                'invitation_id' => $invitation->id,
                'theme_section_type' => $row['theme_section_type'],
                'enabled' => $row['enabled'] ?? true,
                'sort_order' => $row['sort_order'] ?? $index,
                'layout_variant' => $row['layout_variant'] ?? null,
                'content' => $row['content'] ?? [],
                'style' => $row['style'] ?? [],
                'visibility' => $row['visibility'] ?? [],
                'media_refs' => $row['media_refs'] ?? [],
            ]);
        }

        // Customers go live through the account publish endpoint, which checks verification and lifecycle.
        if (! $byCustomer) {
            if ($request->boolean('republish')) {
                $invitation->update(['status' => 'published', 'is_active' => true]);
            } else {
                $invitation->update(['status' => 'draft']);
            }
        }

        AuditLog::record($request->user()?->id, 'invitation.rollback', Invitation::class, $invitation->id, [
            'snapshot_id' => $snapshot->id,
            ...($byCustomer ? ['customer_id' => $customer->id] : []),
        ], $request->ip());

        return response()->json([
            'data' => $invitation->fresh(['catalogTheme', 'sections', 'themeOverride', 'couple', 'family', 'events', 'venues', 'gallery', 'contacts', 'theme']),
            'message' => 'Invitation rolled back',
        ]);
    }
}
