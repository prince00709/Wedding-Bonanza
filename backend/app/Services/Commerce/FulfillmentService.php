<?php

namespace App\Services\Commerce;

use App\Models\Invitation;
use App\Models\Order;
use App\Services\Invitations\SlugService;
use Illuminate\Support\Facades\DB;

class FulfillmentService
{
    public function __construct(private SlugService $slugs) {}

    /**
     * Gives the customer their own invitation, pre-filled from the design's demo so they edit
     * rather than start from a blank page. Exactly one invitation per order.
     */
    public function provision(Order $order): Invitation
    {
        return DB::transaction(function () use ($order) {
            $existing = Invitation::where('order_id', $order->id)->first();
            if ($existing) {
                $this->markFulfilled($order);

                return $existing;
            }

            $order->loadMissing(['design.demoInvitation', 'customer']);
            $design = $order->design;
            $template = $design?->demoInvitation ?? Invitation::where('slug', 'demo')->first();
            $addons = $order->meta['addons'] ?? [];

            $invitation = $template
                ? $template->replicate(['uuid', 'slug', 'preview_token', 'preview_token_expires_at', 'customer_id', 'order_id', 'published_at', 'expires_at', 'lifecycle'])
                : new Invitation;

            $invitation->fill([
                'theme_id' => $design?->id,
                'customer_id' => $order->customer_id,
                'order_id' => $order->id,
                'slug' => $this->slugs->provisional(),
                'title' => $order->customer->name.' — wedding invitation',
                'status' => 'draft',
                'lifecycle' => 'provisioned',
                'is_active' => true,
                'slug_changes' => 0,
                'entitlements' => [
                    'music' => in_array('music', $addons, true),
                    'slug_changes' => 1 + (in_array('custom_slug', $addons, true) ? 5 : 0),
                    'validity_days' => in_array('extended_validity', $addons, true) ? 365 : 90,
                    'branding' => ! in_array('remove_branding', $addons, true),
                ],
            ]);
            $invitation->save();

            if ($template) {
                $this->copyContent($template, $invitation, $template->theme_id === $design?->id);
            }
            $invitation->ensureDefaultSections();

            $this->markFulfilled($order);

            return $invitation;
        });
    }

    private function copyContent(Invitation $from, Invitation $to, bool $sameDesign): void
    {
        $from->loadMissing(['couple', 'theme', 'family', 'events', 'venues', 'gallery', 'contacts', 'sections', 'themeOverride']);

        foreach (['couple', 'theme'] as $one) {
            if ($from->{$one}) {
                $copy = $from->{$one}->replicate();
                $copy->invitation_id = $to->id;
                $copy->save();
            }
        }

        $many = ['family', 'events', 'venues', 'gallery', 'contacts'];
        if ($sameDesign) {
            $many[] = 'sections';
        }
        foreach ($many as $relation) {
            foreach ($from->{$relation} as $row) {
                $copy = $row->replicate();
                $copy->invitation_id = $to->id;
                $copy->save();
            }
        }

        if ($sameDesign && $from->themeOverride) {
            $copy = $from->themeOverride->replicate();
            $copy->invitation_id = $to->id;
            $copy->save();
        }
    }

    private function markFulfilled(Order $order): void
    {
        if ($order->status === Order::PAID) {
            $order->update(['status' => Order::FULFILLED, 'fulfilled_at' => now()]);
        }
    }
}
