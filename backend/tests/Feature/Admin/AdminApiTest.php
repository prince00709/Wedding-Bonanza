<?php

namespace Tests\Feature\Admin;

use App\Models\Coupon;
use App\Models\Customer;
use App\Models\Invitation;
use App\Models\MediaAsset;
use App\Models\Order;
use App\Models\SupportMessage;
use App\Models\Theme;
use App\Models\User;
use Database\Seeders\ThemeSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class AdminApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(ThemeSeeder::class);
        Storage::fake('public');
    }

    private function staff(string $role): User
    {
        $user = User::create(['name' => ucfirst($role).' tester', 'email' => $role.Str::random(6).'@example.test', 'password' => Str::random(24), 'role' => $role]);
        Sanctum::actingAs($user);

        return $user;
    }

    private function customer(): Customer
    {
        return Customer::create(['name' => 'Test Customer', 'email' => 'c'.Str::random(8).'@example.test', 'password' => Str::random(24), 'status' => 'active']);
    }

    private function order(Customer $customer, string $status = Order::PAID): Order
    {
        return Order::create([
            'number' => 'WB-T-'.Str::upper(Str::random(6)), 'customer_id' => $customer->id, 'theme_id' => Theme::query()->value('id'),
            'status' => $status, 'currency' => 'BDT', 'subtotal' => 200000, 'discount_total' => 0, 'total' => 200000,
            'placed_at' => now(), 'paid_at' => $status === Order::PAID ? now() : null,
        ]);
    }

    private function invitation(array $attrs = []): Invitation
    {
        return Invitation::create([
            'theme_id' => Theme::query()->value('id'), 'slug' => 'inv-'.Str::lower(Str::random(8)), 'title' => 'Test invitation',
            'status' => 'draft', 'lifecycle' => 'provisioned', 'is_active' => true, ...$attrs,
        ]);
    }

    public function test_guests_are_rejected(): void
    {
        $this->getJson('/api/admin/dashboard')->assertUnauthorized();
    }

    public function test_customer_tokens_cannot_reach_admin(): void
    {
        Sanctum::actingAs($this->customer());
        $this->getJson('/api/admin/dashboard')->assertStatus(403);
    }

    public static function permissionMatrix(): array
    {
        return [
            'sales sees orders' => ['sales', 'GET', '/api/admin/orders', 200],
            'sales reads theme names for filters' => ['sales', 'GET', '/api/admin/themes', 200],
            'sales cannot edit themes' => ['sales', 'PUT', '/api/admin/themes/1', 403],
            'sales blocked from site' => ['sales', 'GET', '/api/admin/site', 403],
            'sales blocked from audit log' => ['sales', 'GET', '/api/admin/audit-logs', 403],
            'editor blocked from orders' => ['editor', 'GET', '/api/admin/orders', 403],
            'editor blocked from customers' => ['editor', 'GET', '/api/admin/customers', 403],
            'editor sees media' => ['editor', 'GET', '/api/admin/media', 200],
            'editor sees designs' => ['editor', 'GET', '/api/admin/designs', 200],
            'support sees tickets' => ['support', 'GET', '/api/admin/support', 200],
            'support sees team' => ['support', 'GET', '/api/admin/team', 200],
            'support browses media for attachments' => ['support', 'GET', '/api/admin/media', 200],
            'support cannot curate media' => ['support', 'POST', '/api/admin/media/sync', 403],
            'support blocked from coupons' => ['support', 'GET', '/api/admin/coupons', 403],
            'support blocked from site settings' => ['support', 'PUT', '/api/admin/site/settings', 403],
            'admin sees audit log' => ['admin', 'GET', '/api/admin/audit-logs', 200],
        ];
    }

    #[DataProvider('permissionMatrix')]
    public function test_role_permissions(string $role, string $method, string $uri, int $status): void
    {
        $this->staff($role);
        $this->json($method, $uri)->assertStatus($status);
    }

    public function test_lists_use_paginated_envelope_and_ignore_unknown_sorts(): void
    {
        $this->staff('super_admin');
        foreach (range(1, 3) as $i) {
            $this->invitation(['title' => "Invite {$i}"]);
        }

        $this->getJson('/api/admin/invitations?per_page=2&sort=password&dir=sideways')
            ->assertOk()
            ->assertJsonPath('meta.total', 3)
            ->assertJsonPath('meta.per_page', 2)
            ->assertJsonPath('meta.last_page', 2)
            ->assertJsonPath('meta.counts.draft', 3)
            ->assertJsonCount(2, 'data');

        $this->getJson('/api/admin/invitations?q=Invite%202')->assertOk()->assertJsonPath('meta.total', 1);
    }

    public function test_dashboard_ranges(): void
    {
        $this->staff('super_admin');
        $this->getJson('/api/admin/dashboard?range=7d')->assertOk()->assertJsonPath('data.range.preset', '7d');
        $this->getJson('/api/admin/dashboard?from=2026-01-01&to=2026-03-31')->assertOk()
            ->assertJsonPath('data.range.preset', 'custom')->assertJsonPath('data.range.bucket', 'day');
        $this->getJson('/api/admin/dashboard?from=2026-01-01&to=2026-06-30')->assertOk()->assertJsonPath('data.range.bucket', 'week');
        $this->getJson('/api/admin/dashboard?range=12m')->assertOk()->assertJsonPath('data.range.bucket', 'month');
    }

    public function test_exports_stream_each_format(): void
    {
        $this->staff('super_admin');
        $this->order($this->customer());

        $xlsx = $this->get('/api/admin/orders/export?format=xlsx');
        $xlsx->assertOk()->assertHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        $this->assertStringStartsWith('PK', $xlsx->streamedContent());

        $csv = $this->get('/api/admin/customers/export?format=csv');
        $csv->assertOk();
        $this->assertStringContainsString('Test Customer', $csv->streamedContent());

        $pdf = $this->get('/api/admin/invitations/export?format=pdf');
        $pdf->assertOk()->assertHeader('Content-Type', 'application/pdf');
        $this->assertStringStartsWith('%PDF', $pdf->getContent());
    }

    public function test_media_upload_dedupes_and_blocks_deleting_used_files(): void
    {
        $this->staff('editor');
        $file = UploadedFile::fake()->image('Cover Photo.jpg', 900, 600);

        $first = $this->post('/api/admin/media', ['file' => $file, 'folder' => '../../etc'], ['Accept' => 'application/json'])->assertCreated();
        $asset = MediaAsset::findOrFail($first->json('data.id'));
        $this->assertSame('uploads', $asset->folder, 'Unknown folders fall back to the whitelist default.');
        $this->assertNotSame('Cover Photo.jpg', basename($asset->path), 'Stored names are randomised.');
        Storage::disk('public')->assertExists($asset->path);
        $this->assertNotNull($asset->thumb_path);

        $this->post('/api/admin/media', ['file' => $file], ['Accept' => 'application/json'])
            ->assertOk()->assertJsonPath('data.duplicate', true)->assertJsonPath('data.id', $asset->id);

        $this->invitation(['cover_image' => $asset->publicUrl()]);
        $this->deleteJson("/api/admin/media/{$asset->id}")->assertStatus(409)->assertJsonPath('usages.0.type', 'invitation');
        Storage::disk('public')->assertExists($asset->path);
    }

    public function test_media_rejects_disguised_files(): void
    {
        $this->staff('editor');
        $fake = UploadedFile::fake()->createWithContent('photo.jpg', '<?php echo "x";');
        $this->post('/api/admin/media', ['file' => $fake], ['Accept' => 'application/json'])->assertStatus(422);
    }

    public function test_media_update_ignores_protected_fields(): void
    {
        $this->staff('editor');
        $id = $this->post('/api/admin/media', ['file' => UploadedFile::fake()->image('a.png', 40, 40)], ['Accept' => 'application/json'])->json('data.id');
        $this->putJson("/api/admin/media/{$id}", ['name' => 'Renamed', 'disk' => 'local', 'path' => '../../.env'])->assertOk();
        $asset = MediaAsset::findOrFail($id);
        $this->assertSame('Renamed', $asset->name);
        $this->assertSame('public', $asset->disk);
        $this->assertStringNotContainsString('..', $asset->path);
    }

    public function test_coupon_design_scope_is_enforced(): void
    {
        $this->staff('sales');
        [$royal, $garden] = [Theme::where('slug', 'royal')->firstOrFail(), Theme::where('slug', 'garden')->firstOrFail()];

        $this->postJson('/api/admin/coupons', ['code' => 'bad', 'type' => 'percent', 'value' => 10, 'theme_ids' => [999999]])->assertStatus(422);
        $this->postJson('/api/admin/coupons', ['code' => 'over', 'type' => 'percent', 'value' => 150])->assertStatus(422)->assertJsonValidationErrors('value');
        $this->postJson('/api/admin/coupons', ['code' => 'royal10', 'type' => 'percent', 'value' => 10, 'theme_ids' => [$royal->id]])->assertCreated();

        $coupon = Coupon::where('code', 'ROYAL10')->firstOrFail();
        $this->assertNull($coupon->unusableReason(100000, null, $royal->id));
        $this->assertSame('This code does not apply to this design.', $coupon->unusableReason(100000, null, $garden->id));
    }

    public function test_invitation_delete_guard_protects_paid_orders(): void
    {
        $this->staff('editor');
        $paid = $this->invitation(['order_id' => $this->order($this->customer())->id]);
        $draft = $this->invitation();

        $this->deleteJson("/api/admin/invitations/{$paid->id}")->assertStatus(422);
        $this->assertModelExists($paid);
        $this->deleteJson("/api/admin/invitations/{$draft->id}")->assertOk();
        $this->assertDatabaseMissing('invitations', ['id' => $draft->id]);
    }

    public function test_invitation_duplicate_starts_as_unowned_draft(): void
    {
        $this->staff('editor');
        $source = $this->invitation(['status' => 'published', 'customer_id' => $this->customer()->id]);

        $id = $this->postJson("/api/admin/invitations/{$source->id}/duplicate")->assertCreated()->json('data.id');
        $copy = Invitation::findOrFail($id);
        $this->assertSame('draft', $copy->status);
        $this->assertNull($copy->customer_id);
        $this->assertNull($copy->order_id);
        $this->assertNotSame($source->slug, $copy->slug);
    }

    public function test_support_flow_links_customer_and_tracks_replies(): void
    {
        $customer = $this->customer();
        $this->postJson('/api/contact', ['name' => 'Guest', 'email' => $customer->email, 'subject' => 'Need help', 'body' => 'Hello'])->assertCreated();
        $ticket = SupportMessage::firstOrFail();
        $this->assertSame($customer->id, $ticket->customer_id);

        $agent = $this->staff('support');
        $this->postJson("/api/admin/support/{$ticket->id}/replies", ['body' => 'Checking internally', 'is_internal' => true])->assertCreated();
        $this->assertSame('open', $ticket->fresh()->status, 'Internal notes do not change the status.');

        $this->postJson("/api/admin/support/{$ticket->id}/replies", ['body' => 'We fixed it'])->assertCreated();
        $ticket->refresh();
        $this->assertSame('pending', $ticket->status);
        $this->assertSame($agent->id, $ticket->assigned_to);
        $this->assertDatabaseHas('support_replies', ['support_message_id' => $ticket->id, 'is_internal' => false, 'emailed' => true]);

        $this->getJson('/api/admin/support?status=pending')->assertOk()->assertJsonPath('meta.counts.pending', 1)->assertJsonCount(1, 'data');
        $this->putJson("/api/admin/support/{$ticket->id}", ['assigned_to' => User::create(['name' => 'Ed', 'email' => 'ed@example.test', 'password' => Str::random(24), 'role' => 'editor'])->id])
            ->assertStatus(422);
    }

    public function test_site_drafts_stay_private_until_published(): void
    {
        $this->staff('editor');
        $section = ['theme_section_type' => 'hero', 'enabled' => true, 'sort_order' => 0, 'content' => ['headline' => 'Live headline']];
        $this->putJson('/api/admin/site/sections', ['sections' => [$section]])->assertOk();
        $this->postJson('/api/admin/site/publish', ['label' => 'First'])->assertOk();
        $this->getJson('/api/admin/site')->assertJsonPath('data.has_unpublished_changes', false)->assertJsonPath('data.snapshots.0.label', 'First');

        $id = $this->getJson('/api/admin/site')->json('data.sections.0.id');
        $this->putJson('/api/admin/site/sections', ['sections' => [['id' => $id, ...$section, 'content' => ['headline' => 'Draft headline']]]])->assertOk();
        $this->putJson('/api/admin/site/settings', ['meta' => ['social' => ['instagram' => 'javascript:alert(1)']]])->assertStatus(422);

        $this->getJson('/api/site')->assertJsonPath('data.sections.0.content.headline', 'Live headline');
        $this->getJson('/api/admin/site/preview')->assertJsonPath('data.sections.0.content.headline', 'Draft headline');
        $this->getJson('/api/admin/site')->assertJsonPath('data.has_unpublished_changes', true);
    }

    public function test_login_appearance_sanitises_links_and_keeps_drafts_private(): void
    {
        $this->staff('editor');
        $config = $this->getJson('/api/admin/login-appearance')->assertOk()->json('data.appearance.config');
        $this->postJson('/api/admin/login-appearance/publish')->assertOk();

        $config['auth']['headline'] = 'Draft only';
        $config['nav']['links'] = [['label' => 'Home', 'href' => 'javascript:alert(1)']];
        $config['hero']['gradient'] = 'url(https://tracker.example/x.png)';
        $config['appearance']['button'] = ['style' => 'outline', 'radius' => 12];
        $saved = $this->putJson('/api/admin/login-appearance', ['config' => $config])->assertOk()->json('data.config');

        $this->assertSame([['label' => 'Home', 'href' => '/']], $saved['nav']['links'], 'Unsafe links are neutralised and removed defaults stay removed.');
        $this->assertStringNotContainsString('url(', $saved['hero']['gradient']);
        $this->assertSame(['style' => 'outline', 'radius' => 12], $saved['appearance']['button']);
        $this->assertNotSame('Draft only', $this->getJson('/api/login-appearance')->json('data.config.auth.headline'));
    }

    public function test_search_is_permission_aware(): void
    {
        $this->order($this->customer());
        $this->staff('editor');
        $types = collect($this->getJson('/api/admin/search?q=Test')->assertOk()->json('data'))->pluck('type');
        $this->assertNotContains('orders', $types);
        $this->assertNotContains('customers', $types);
    }

    public function test_customer_studio_cannot_bypass_publishing_or_inject_css(): void
    {
        $customer = $this->customer();
        $invitation = $this->invitation(['customer_id' => $customer->id, 'title' => 'Original']);
        $this->staff('editor');
        $this->putJson("/api/admin/invitations/{$invitation->id}/overrides", ['section_style' => ['hero' => ['pad' => 1]], 'custom_css' => ['root' => 'a{}']])->assertOk();
        $snapshot = $this->postJson("/api/admin/invitations/{$invitation->id}/publish", ['label' => str_repeat('x', 400)])->assertOk()->json('data.snapshot');
        $this->assertSame(120, mb_strlen($snapshot['label']));
        $invitation->refresh()->update(['status' => 'draft', 'title' => 'Edited']);

        Sanctum::actingAs($customer, [], 'sanctum');
        $this->putJson("/api/account/invitations/{$invitation->id}", ['title' => 'Mine', 'status' => 'published', 'slug' => 'stolen'])->assertOk();
        $this->putJson("/api/account/invitations/{$invitation->id}/theme", ['custom_css' => 'body{display:none}', 'card_headline' => 'Hi'])->assertOk();
        $this->putJson("/api/account/invitations/{$invitation->id}/overrides", ['tokens' => ['color' => ['brand' => '#111111']], 'custom_css' => ['root' => 'x']])->assertOk();
        $this->postJson("/api/account/invitations/{$invitation->id}/rollback", ['snapshot_id' => $snapshot['id'], 'republish' => true])->assertOk();

        $invitation->refresh();
        $this->assertSame('draft', $invitation->status, 'Customers go live only through the account publish endpoint.');
        $this->assertNotSame('stolen', $invitation->slug);
        $this->assertSame('Original', $invitation->title);
        $this->assertNull($invitation->theme->custom_css);
        $this->assertSame(['root' => 'a{}'], $invitation->themeOverride->custom_css);
        $this->assertSame(['hero' => ['pad' => 1]], $invitation->themeOverride->section_style, 'Saving colours keeps other overrides.');
        $this->assertNull(\App\Models\AuditLog::query()->where('action', 'invitation.rollback')->value('user_id'));
    }
}
