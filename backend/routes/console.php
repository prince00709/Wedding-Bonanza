<?php

use App\Models\Invitation;
use App\Models\Order;
use App\Services\Commerce\OrderService;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

/*
 * Orders awaiting manual verification are left alone: a person has to look at the proof.
 */
Artisan::command('orders:cancel-stale {--hours=48}', function (OrderService $orders) {
    $cutoff = now()->subHours(max(1, (int) $this->option('hours')));
    $count = 0;
    Order::query()
        ->whereIn('status', [Order::PENDING, Order::FAILED])
        ->where('created_at', '<', $cutoff)
        ->each(function (Order $order) use ($orders, &$count) {
            $orders->cancel($order);
            $count++;
        });
    $this->info("Cancelled {$count} stale unpaid order(s).");
})->purpose('Cancel unpaid orders older than the given number of hours');

/*
 * Public access already stops at expires_at; this keeps the lifecycle the customer sees in step.
 */
Artisan::command('invitations:expire', function () {
    $count = Invitation::query()
        ->where('lifecycle', 'live')
        ->whereNotNull('expires_at')
        ->where('expires_at', '<=', now())
        ->update(['lifecycle' => 'expired']);
    $this->info("Marked {$count} invitation(s) as expired.");
})->purpose('Mark live invitations past their expiry date as expired');

Schedule::command('orders:cancel-stale')->hourly()->withoutOverlapping();
Schedule::command('invitations:expire')->dailyAt('00:15')->withoutOverlapping();
