<?php

namespace App\Console\Commands;

use App\Models\MediaAsset;
use App\Services\Media\MediaService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Storage;

/**
 * Registers files already on disk in the media library: uploads on the public
 * disk that have no row yet, and the site's bundled imagery (read-only).
 * Safe to run repeatedly; existing rows are left untouched except for missing thumbnails.
 */
class MediaSync extends Command
{
    protected $signature = 'media:sync {--thumbs : Regenerate missing thumbnails for existing rows}';

    protected $description = 'Index existing uploads and site imagery into the media library';

    public function handle(MediaService $media): int
    {
        $result = self::scan($media, (bool) $this->option('thumbs'));
        $this->info("Added {$result['added']} assets ({$result['site']} site, {$result['uploads']} uploads), {$result['thumbs']} thumbnails built.");

        return self::SUCCESS;
    }

    /** @return array{added: int, site: int, uploads: int, thumbs: int} */
    public static function scan(MediaService $media, bool $thumbs = true): array
    {
        $stats = ['added' => 0, 'site' => 0, 'uploads' => 0, 'thumbs' => 0];
        $known = MediaAsset::query()->get(['disk', 'path'])->map(fn ($a) => $a->disk.':'.$a->path)->flip();

        $disk = Storage::disk('public');
        foreach ($disk->allFiles() as $path) {
            if (str_starts_with($path, 'thumbs/') || str_starts_with(basename($path), '.') || isset($known['public:'.$path])) {
                continue;
            }
            $ext = strtolower(pathinfo($path, PATHINFO_EXTENSION));
            if (! in_array($ext, MediaService::EXTENSIONS, true)) {
                continue;
            }
            $abs = $disk->path($path);
            $asset = self::register($media, $abs, [
                'path' => $path,
                'url' => url($disk->url($path)),
                'disk' => 'public',
                'source' => MediaAsset::SOURCE_UPLOAD,
                'folder' => explode('/', $path)[0] ?: 'uploads',
            ]);
            if ($asset) {
                $stats['added']++;
                $stats['uploads']++;
                $stats['thumbs'] += (int) ($asset->kind === 'image' && $asset->thumb_path);
            }
        }

        $root = realpath((string) config('media.site_root'));
        if ($root) {
            foreach (config('media.site_dirs', []) as $dir) {
                $base = $root.DIRECTORY_SEPARATOR.$dir;
                if (! is_dir($base)) {
                    continue;
                }
                $it = new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator($base, \FilesystemIterator::SKIP_DOTS));
                foreach ($it as $file) {
                    /** @var \SplFileInfo $file */
                    $ext = strtolower($file->getExtension());
                    if (! $file->isFile() || ! in_array($ext, MediaService::EXTENSIONS, true)) {
                        continue;
                    }
                    $rel = str_replace(DIRECTORY_SEPARATOR, '/', substr($file->getPathname(), strlen($root) + 1));
                    if (isset($known['site:'.$rel])) {
                        continue;
                    }
                    $asset = self::register($media, $file->getPathname(), [
                        'path' => $rel,
                        'url' => '/'.$rel,
                        'disk' => 'site',
                        'source' => MediaAsset::SOURCE_SITE,
                        'folder' => 'site/'.str_replace('/', '-', dirname($rel)),
                    ]);
                    if ($asset) {
                        $stats['added']++;
                        $stats['site']++;
                        $stats['thumbs'] += (int) ($asset->kind === 'image' && $asset->thumb_path);
                    }
                }
            }
        }

        if ($thumbs) {
            MediaAsset::query()->where('kind', 'image')->whereNull('thumb_path')->each(function (MediaAsset $a) use ($media, &$stats) {
                $stats['thumbs'] += (int) $media->thumbnail($a);
            });
        }

        return $stats;
    }

    private static function register(MediaService $media, string $abs, array $attrs): ?MediaAsset
    {
        $mime = @mime_content_type($abs) ?: null;
        if (! $mime || ! isset(MediaService::MIMES[$mime])) {
            return null;
        }
        $kind = MediaService::kindForMime($mime);
        $dims = $kind === 'image' ? @getimagesize($abs) : null;
        $name = $media->displayName(basename($abs));

        $asset = MediaAsset::create([
            ...$attrs,
            'name' => $name ?: basename($abs),
            'original_name' => basename($abs),
            'mime' => $mime,
            'kind' => $kind,
            'size' => @filesize($abs) ?: null,
            'hash' => @sha1_file($abs) ?: null,
            'width' => $dims[0] ?? null,
            'height' => $dims[1] ?? null,
            'tags' => [],
        ]);
        if ($kind === 'image') {
            $media->thumbnail($asset);
        }

        return $asset->fresh();
    }
}
