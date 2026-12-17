<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

/**
 * Prints EXPLAIN plans and median timings for the admin panel's hot queries,
 * so index changes can be compared before and after a migration.
 */
class AdminExplain extends Command
{
    protected $signature = 'admin:explain {--runs=25 : Timed executions per query} {--json : Emit JSON}';

    protected $description = 'EXPLAIN and time the admin panel list and dashboard queries';

    public function handle(): int
    {
        $since = now()->subDays(30)->toDateTimeString();
        $queries = [
            'orders.list_by_status' => ["SELECT id FROM orders WHERE status = ? ORDER BY id DESC LIMIT 20", ['fulfilled']],
            'orders.list_by_date' => ["SELECT id FROM orders WHERE created_at >= ? ORDER BY created_at DESC LIMIT 20", [$since]],
            'orders.revenue_by_day' => ["SELECT DATE(paid_at) d, SUM(total) FROM orders WHERE status IN ('paid','fulfilled') AND paid_at >= ? GROUP BY d", [$since]],
            'invitations.list_by_status' => ["SELECT id FROM invitations WHERE status = ? ORDER BY created_at DESC LIMIT 20", ['draft']],
            'invitations.created_by_day' => ["SELECT DATE(created_at) d, COUNT(*) FROM invitations WHERE created_at >= ? GROUP BY d", [$since]],
            'customers.registered_range' => ["SELECT id FROM customers WHERE created_at >= ? ORDER BY created_at DESC LIMIT 25", [$since]],
            'support.list_by_status' => ["SELECT id FROM support_messages WHERE status = ? ORDER BY created_at DESC LIMIT 25", ['open']],
            'media.list_newest' => ["SELECT id FROM media_assets ORDER BY created_at DESC LIMIT 48", []],
            'themes.catalog' => ["SELECT id FROM themes WHERE status = ? ORDER BY sort_order", ['published']],
            'audit.recent' => ["SELECT id FROM audit_logs ORDER BY created_at DESC LIMIT 50", []],
        ];

        $report = [];
        foreach ($queries as $name => [$sql, $bindings]) {
            $plan = DB::select('EXPLAIN '.$sql, $bindings);
            $times = [];
            for ($i = 0; $i < (int) $this->option('runs'); $i++) {
                $t = hrtime(true);
                DB::select($sql, $bindings);
                $times[] = (hrtime(true) - $t) / 1e6;
            }
            sort($times);
            $report[$name] = [
                'plan' => array_map(fn ($r) => [
                    'table' => $r->table ?? null,
                    'type' => $r->type ?? null,
                    'key' => $r->key ?? null,
                    'rows' => $r->rows ?? null,
                    'extra' => $r->Extra ?? null,
                ], $plan),
                'median_ms' => round($times[intdiv(count($times), 2)], 3),
            ];
        }

        if ($this->option('json')) {
            $this->line(json_encode($report, JSON_PRETTY_PRINT));

            return self::SUCCESS;
        }

        foreach ($report as $name => $r) {
            $p = $r['plan'][0];
            $this->line(sprintf('%-30s type=%-6s key=%-40s rows=%-5s %-35s %6.3f ms',
                $name, $p['type'], $p['key'] ?? '-', $p['rows'], $p['extra'] ?? '', $r['median_ms']));
        }

        return self::SUCCESS;
    }
}
