<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Middleware\EnsureAdminPermission;
use App\Models\AuditLog;
use App\Models\Customer;
use App\Models\MediaAsset;
use App\Models\Order;
use App\Models\SupportMessage;
use App\Models\SupportReply;
use App\Models\User;
use App\Services\Export\Exporter;
use App\Support\Admin\ListQuery;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\Response;

class SupportAdminController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $q = $this->filtered($request);
        $sort = $request->string('sort')->toString();
        $dir = $request->input('dir') === 'asc' ? 'asc' : 'desc';
        if ($sort === 'priority') {
            $q->orderByRaw("CASE priority WHEN 'urgent' THEN 4 WHEN 'high' THEN 3 WHEN 'normal' THEN 2 ELSE 1 END {$dir}")->orderByDesc('id');
        } else {
            ListQuery::sort($q, $request, ['created_at' => 'created_at', 'last_reply_at' => 'last_reply_at', 'updated_at' => 'updated_at'], 'created_at');
        }

        $counts = $this->filtered($request, withStatus: false, light: true)->selectRaw('status, COUNT(*) c')->groupBy('status')->pluck('c', 'status');

        return response()->json(ListQuery::paginate($q, $request, fn (SupportMessage $m) => $m->toAdminArray(), 25, 100, [
            'counts' => ['all' => (int) $counts->sum(), ...collect(SupportMessage::STATUSES)->mapWithKeys(fn ($s) => [$s => (int) ($counts[$s] ?? 0)])->all()],
            'mine' => SupportMessage::query()->where('assigned_to', $request->user()->id)->whereIn('status', ['open', 'pending'])->count(),
            'unassigned' => SupportMessage::query()->whereNull('assigned_to')->whereIn('status', ['open', 'pending'])->count(),
        ]));
    }

    public function show(int $id): JsonResponse
    {
        $ticket = SupportMessage::with(['assignee:id,name', 'replies.author:id,name'])->withCount('replies')->findOrFail($id);
        $customer = $ticket->customer_id ? Customer::find($ticket->customer_id) : Customer::query()->where('email', $ticket->email)->first();

        return response()->json(['data' => [
            ...$ticket->toAdminArray(),
            'replies' => $ticket->replies->map->toAdminArray()->values(),
            'customer' => $customer ? [
                ...$customer->toPublicArray(),
                'status' => $customer->status,
                'orders_count' => $customer->orders()->count(),
                'total_spent' => (int) $customer->orders()->whereIn('status', [Order::PAID, Order::FULFILLED])->sum('total'),
                'invitations_count' => $customer->invitations()->count(),
                'recent_orders' => $customer->orders()->limit(3)->get(['number', 'status', 'total', 'created_at'])
                    ->map(fn ($o) => ['number' => $o->number, 'status' => $o->status, 'total' => $o->total, 'at' => $o->created_at?->toIso8601String()]),
            ] : null,
            'other_tickets' => SupportMessage::query()->where('email', $ticket->email)->where('id', '!=', $ticket->id)->latest('id')->limit(5)
                ->get(['id', 'subject', 'status', 'created_at'])->map(fn ($t) => ['id' => $t->id, 'ticket' => $t->ticketNumber(), 'subject' => $t->subject, 'status' => $t->status, 'at' => $t->created_at?->toIso8601String()]),
        ]]);
    }

    public function reply(Request $request, int $id): JsonResponse
    {
        $ticket = SupportMessage::findOrFail($id);
        $data = $request->validate([
            'body' => ['required', 'string', 'max:5000'],
            'is_internal' => ['boolean'],
            'attachment_ids' => ['nullable', 'array', 'max:5'],
            'attachment_ids.*' => ['integer', 'exists:media_assets,id'],
            'status' => ['nullable', Rule::in(SupportMessage::STATUSES)],
        ]);
        $internal = (bool) ($data['is_internal'] ?? false);
        $attachments = MediaAsset::query()->whereIn('id', $data['attachment_ids'] ?? [])->get()
            ->map(fn (MediaAsset $a) => ['id' => $a->id, 'name' => $a->name, 'url' => $a->publicUrl(), 'thumb_url' => $a->thumbUrl(), 'mime' => $a->mime, 'size' => $a->size])->values()->all();

        $reply = DB::transaction(function () use ($ticket, $data, $internal, $attachments, $request) {
            $reply = SupportReply::create([
                'support_message_id' => $ticket->id,
                'user_id' => $request->user()->id,
                'body' => $data['body'],
                'is_internal' => $internal,
                'attachments' => $attachments,
            ]);
            $patch = ['last_reply_at' => now()];
            if (! empty($data['status'])) {
                $patch['status'] = $data['status'];
            } elseif (! $internal && $ticket->status === 'open') {
                $patch['status'] = 'pending';
            }
            if (! $ticket->assigned_to) {
                $patch['assigned_to'] = $request->user()->id;
            }
            $ticket->update($patch);

            return $reply;
        });

        if (! $internal) {
            try {
                $body = $data['body'].($attachments ? "\n\nAttachments:\n".implode("\n", array_map(fn ($a) => $a['name'].': '.$a['url'], $attachments)) : '');
                Mail::raw($body, fn ($m) => $m->to($ticket->email, $ticket->name)->subject('Re: '.$ticket->subject.' ['.$ticket->ticketNumber().']'));
                $reply->update(['emailed' => true]);
            } catch (\Throwable $e) {
                Log::warning('Support reply email failed', ['ticket' => $ticket->id, 'error' => $e->getMessage()]);
            }
        }
        AuditLog::record($request->user()->id, $internal ? 'support.note' : 'support.reply', SupportMessage::class, $ticket->id, null, $request->ip());

        return response()->json([
            'data' => $reply->fresh('author')->toAdminArray(),
            'message' => $internal ? 'Internal note added' : ($reply->fresh()->emailed ? 'Reply sent to '.$ticket->email : 'Reply saved, but the email could not be sent. Check the mail settings.'),
        ], 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $ticket = SupportMessage::findOrFail($id);
        $data = $request->validate([
            'status' => ['sometimes', Rule::in(SupportMessage::STATUSES)],
            'priority' => ['sometimes', Rule::in(SupportMessage::PRIORITIES)],
            'assigned_to' => ['sometimes', 'nullable', 'integer', Rule::exists('users', 'id')],
        ]);
        if (array_key_exists('assigned_to', $data) && $data['assigned_to'] && ! EnsureAdminPermission::can(User::find($data['assigned_to'])?->role, 'support')) {
            return response()->json(['message' => 'That team member cannot handle support tickets.', 'errors' => ['assigned_to' => ['Pick someone with support access.']]], 422);
        }
        $ticket->update($data);
        AuditLog::record($request->user()->id, 'support.update', SupportMessage::class, $ticket->id, $data, $request->ip());

        return response()->json(['data' => $ticket->fresh('assignee')->toAdminArray(), 'message' => 'Ticket updated']);
    }

    public function bulk(Request $request): JsonResponse
    {
        $data = $request->validate([
            'ids' => ['required', 'array', 'min:1', 'max:200'],
            'ids.*' => ['integer'],
            'status' => ['nullable', Rule::in(SupportMessage::STATUSES)],
            'priority' => ['nullable', Rule::in(SupportMessage::PRIORITIES)],
            'assigned_to' => ['nullable', 'integer', Rule::exists('users', 'id')],
        ]);
        $patch = array_filter(collect($data)->only(['status', 'priority', 'assigned_to'])->all(), fn ($v) => $v !== null);
        abort_if($patch === [], 422, 'Choose what to change.');
        $count = SupportMessage::query()->whereIn('id', $data['ids'])->update($patch);
        AuditLog::record($request->user()->id, 'support.bulk', SupportMessage::class, null, ['ids' => $data['ids'], ...$patch], $request->ip());

        return response()->json(['data' => ['done' => $count], 'message' => $count.' '.Str::plural('ticket', $count).' updated']);
    }

    public function export(Request $request, Exporter $exporter): Response
    {
        $q = $this->filtered($request)->latest('id');
        if ($ids = ListQuery::ids($request)) {
            $q->whereIn('id', $ids);
        }

        return $exporter->download((string) $request->input('format', 'xlsx'), 'Support tickets', [
            'ticket' => ['Ticket'],
            'subject' => ['Subject'],
            'name' => ['From'],
            'email' => ['Email'],
            'status' => ['Status'],
            'priority' => ['Priority'],
            'assignee' => ['Assigned to'],
            'replies' => ['Replies', 'number'],
            'created_at' => ['Received', 'datetime'],
            'last_reply_at' => ['Last reply', 'datetime'],
        ], $q, fn (SupportMessage $m) => [
            'ticket' => $m->ticketNumber(), 'subject' => $m->subject, 'name' => $m->name, 'email' => $m->email,
            'status' => ucfirst($m->status), 'priority' => ucfirst($m->priority ?? 'normal'), 'assignee' => $m->assignee?->name,
            'replies' => $m->replies_count, 'created_at' => $m->created_at, 'last_reply_at' => $m->last_reply_at,
        ]);
    }

    private function filtered(Request $request, bool $withStatus = true, bool $light = false): Builder
    {
        $q = SupportMessage::query();
        if (! $light) {
            $q->with('assignee:id,name')->withCount('replies');
        }
        if ($search = trim($request->string('q')->toString())) {
            $like = ListQuery::like($search);
            $digits = preg_replace('/\D/', '', $search);
            $q->where(function ($w) use ($like, $digits, $search) {
                $w->where('name', 'like', $like)->orWhere('email', 'like', $like)->orWhere('subject', 'like', $like);
                if ($digits !== '' && (ctype_digit($search) || preg_match('/^t-?\d+$/i', $search))) {
                    $w->orWhere('id', (int) $digits);
                }
            });
        }
        if ($withStatus && ($status = $request->string('status')->toString())) {
            $q->whereIn('status', explode(',', $status));
        }
        if ($priority = $request->string('priority')->toString()) {
            $q->where('priority', $priority);
        }
        $assigned = $request->string('assigned')->toString();
        if ($assigned === 'me') {
            $q->where('assigned_to', $request->user()->id);
        } elseif ($assigned === 'none') {
            $q->whereNull('assigned_to');
        } elseif (ctype_digit($assigned)) {
            $q->where('assigned_to', (int) $assigned);
        }
        ListQuery::dateRange($q, $request, 'created_at');

        return $q;
    }
}
