<?php

namespace App\Support\Admin;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

/**
 * Shared server-side list behaviour for admin tables: whitelisted sorting,
 * date ranges, id selection and a consistent pagination envelope.
 */
final class ListQuery
{
    /**
     * @param  array<string, string>  $allowed  public sort key => column
     */
    public static function sort(Builder $query, Request $request, array $allowed, string $default, string $defaultDir = 'desc'): void
    {
        $key = $request->string('sort')->toString();
        $column = $allowed[$key] ?? $allowed[$default] ?? $default;
        $dir = strtolower($request->string('dir')->toString()) === 'asc' ? 'asc' : ($request->filled('dir') ? 'desc' : $defaultDir);

        $query->orderBy($column, $dir);
        if ($column !== 'id' && ! str_ends_with($column, '.id')) {
            $query->orderBy($query->getModel()->getQualifiedKeyName(), $dir);
        }
    }

    public static function dateRange(Builder $query, Request $request, string $column, string $prefix = ''): void
    {
        $from = $request->string($prefix.'from')->toString();
        $to = $request->string($prefix.'to')->toString();
        if ($from !== '' && ($d = self::date($from))) {
            $query->where($column, '>=', $d->startOfDay());
        }
        if ($to !== '' && ($d = self::date($to))) {
            $query->where($column, '<=', $d->endOfDay());
        }
    }

    public static function date(string $value): ?Carbon
    {
        try {
            return Carbon::parse($value);
        } catch (\Throwable) {
            return null;
        }
    }

    /** @return list<int> */
    public static function ids(Request $request, string $key = 'ids'): array
    {
        $raw = $request->input($key, []);
        if (is_string($raw)) {
            $raw = explode(',', $raw);
        }

        return array_values(array_unique(array_filter(array_map('intval', (array) $raw), fn ($id) => $id > 0)));
    }

    public static function like(string $term): string
    {
        return '%'.addcslashes($term, '%_\\').'%';
    }

    /**
     * Paginates and maps rows, returning the standard admin list envelope.
     */
    public static function paginate(Builder $query, Request $request, callable $map, int $default = 20, int $max = 100, array $extraMeta = []): array
    {
        $perPage = max(1, min($max, (int) $request->input('per_page', $default)));
        $page = $query->paginate($perPage)->withQueryString();

        return [
            'data' => collect($page->items())->map($map)->values(),
            'meta' => [
                'total' => $page->total(),
                'page' => $page->currentPage(),
                'per_page' => $page->perPage(),
                'last_page' => $page->lastPage(),
                'from' => $page->firstItem(),
                'to' => $page->lastItem(),
                ...$extraMeta,
            ],
        ];
    }
}
