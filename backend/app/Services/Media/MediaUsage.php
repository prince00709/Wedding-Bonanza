<?php

namespace App\Services\Media;

use App\Models\MediaAsset;
use App\Support\Admin\ListQuery;
use Illuminate\Support\Facades\DB;

/**
 * Finds where a media file is referenced so deletion cannot break a live page.
 * References are stored as URLs or relative paths (plain or JSON-escaped), so
 * each column is matched on the asset's storage path.
 */
class MediaUsage
{
    /** @return list<array{type: string, id: int, label: string, field: string, link: ?string}> */
    public function find(MediaAsset $asset): array
    {
        $needles = $this->needles($asset);
        if ($needles === []) {
            return [];
        }
        $usages = [];

        $match = function ($query, array $columns) use ($needles) {
            $query->where(function ($w) use ($columns, $needles) {
                foreach ($columns as $col) {
                    foreach ($needles as $n) {
                        $w->orWhere($col, 'like', $n);
                    }
                }
            });

            return $query;
        };

        foreach ($match(DB::table('invitations')->select('id', 'title', 'cover_image', 'music_url'), ['cover_image', 'music_url'])->limit(50)->get() as $r) {
            $usages[] = $this->row('invitation', $r->id, $r->title, $this->field($r, ['cover_image' => 'Cover image', 'music_url' => 'Music'], $needles), "/admin/invitations/{$r->id}");
        }

        foreach ($match(DB::table('couple_details')->select('invitation_id', 'bride_photo', 'groom_photo'), ['bride_photo', 'groom_photo'])->limit(50)->get() as $r) {
            $usages[] = $this->row('invitation', $r->invitation_id, $this->invitationTitle($r->invitation_id), $this->field($r, ['bride_photo' => 'Bride photo', 'groom_photo' => 'Groom photo'], $needles), "/admin/invitations/{$r->invitation_id}");
        }

        foreach ([['gallery_items', 'image_path', 'Gallery'], ['family_details', 'photo', 'Family photo'], ['venues', 'image', 'Venue image']] as [$table, $col, $label]) {
            foreach ($match(DB::table($table)->select('invitation_id'), [$col])->limit(50)->get() as $r) {
                $usages[] = $this->row('invitation', $r->invitation_id, $this->invitationTitle($r->invitation_id), $label, "/admin/invitations/{$r->invitation_id}");
            }
        }

        foreach ($match(DB::table('invitation_sections')->select('invitation_id', 'theme_section_type'), ['content', 'media_refs'])->limit(50)->get() as $r) {
            $usages[] = $this->row('invitation', $r->invitation_id, $this->invitationTitle($r->invitation_id), 'Section: '.$r->theme_section_type, "/admin/invitations/{$r->invitation_id}");
        }

        foreach ($match(DB::table('themes')->select('id', 'name', 'preview_image', 'art'), ['preview_image', 'art'])->get() as $r) {
            $usages[] = $this->row('theme', $r->id, $r->name, $this->field($r, ['preview_image' => 'Preview image', 'art' => 'Theme art'], $needles), '/admin/themes');
        }

        foreach ($match(DB::table('site_sections')->select('id', 'theme_section_type'), ['content', 'media_refs'])->get() as $r) {
            $usages[] = $this->row('marketing', $r->id, 'Marketing site', 'Section: '.$r->theme_section_type, '/admin/marketing');
        }
        if ($match(DB::table('site_settings'), ['meta'])->exists()) {
            $usages[] = $this->row('marketing', 0, 'Marketing site', 'SEO / social image', '/admin/marketing');
        }
        if ($match(DB::table('login_appearances'), ['config'])->exists()) {
            $usages[] = $this->row('login', 0, 'Login page', 'Logo or background', '/admin/login-appearance');
        }

        // What is live right now: the latest published snapshot of every surface.
        $latest = DB::table('content_snapshots')->selectRaw('MAX(id) as id')->groupBy('surface', 'subject_id');
        foreach ($match(DB::table('content_snapshots')->select('id', 'surface', 'subject_id')->whereIn('id', $latest), ['payload'])->get() as $r) {
            $usages[] = $this->row('published', (int) $r->subject_id, match ($r->surface) {
                'marketing' => 'Published marketing site',
                'admin_login' => 'Published login page',
                default => 'Published invitation #'.$r->subject_id,
            }, 'Live snapshot', null);
        }

        foreach ($match(DB::table('support_replies')->select('support_message_id'), ['attachments'])->limit(20)->get() as $r) {
            $usages[] = $this->row('support', $r->support_message_id, sprintf('Ticket T-%05d', $r->support_message_id), 'Reply attachment', '/admin/support?ticket='.$r->support_message_id);
        }

        return array_values(array_unique($usages, SORT_REGULAR));
    }

    /** @return list<string> LIKE patterns for the plain and JSON-escaped forms of the path */
    private function needles(MediaAsset $asset): array
    {
        $values = array_filter([$asset->path, $asset->cdn_url]);
        $out = [];
        foreach ($values as $v) {
            $v = ltrim((string) $v, '/');
            if (strlen($v) < 6) {
                continue;
            }
            $out[] = ListQuery::like($v);
            $escaped = str_replace('/', '\\/', $v);
            if ($escaped !== $v) {
                $out[] = ListQuery::like($escaped);
            }
        }

        return array_values(array_unique($out));
    }

    private function field(object $row, array $labels, array $needles): string
    {
        foreach ($labels as $col => $label) {
            $value = (string) ($row->{$col} ?? '');
            foreach ($needles as $n) {
                $plain = stripslashes(trim($n, '%'));
                if ($value !== '' && (str_contains($value, $plain) || str_contains(stripslashes($value), $plain))) {
                    return $label;
                }
            }
        }

        return implode(' / ', $labels);
    }

    private function invitationTitle(int $id): string
    {
        static $cache = [];

        return $cache[$id] ??= (string) (DB::table('invitations')->where('id', $id)->value('title') ?? "Invitation #{$id}");
    }

    private function row(string $type, int $id, ?string $label, string $field, ?string $link): array
    {
        return ['type' => $type, 'id' => $id, 'label' => (string) $label, 'field' => $field, 'link' => $link];
    }
}
