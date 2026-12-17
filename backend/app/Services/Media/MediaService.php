<?php

namespace App\Services\Media;

use App\Models\MediaAsset;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class MediaService
{
    /** Server-detected MIME => [kind, canonical extension]. SVG is excluded on purpose (script injection). */
    public const MIMES = [
        'image/jpeg' => ['image', 'jpg'],
        'image/png' => ['image', 'png'],
        'image/webp' => ['image', 'webp'],
        'image/gif' => ['image', 'gif'],
        'video/mp4' => ['video', 'mp4'],
        'video/webm' => ['video', 'webm'],
        'audio/mpeg' => ['audio', 'mp3'],
        'audio/mp3' => ['audio', 'mp3'],
        'audio/wav' => ['audio', 'wav'],
        'audio/x-wav' => ['audio', 'wav'],
        'audio/ogg' => ['audio', 'ogg'],
        'application/ogg' => ['audio', 'ogg'],
        'application/pdf' => ['document', 'pdf'],
    ];

    public const EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp', 'gif', 'mp4', 'webm', 'mp3', 'wav', 'ogg', 'pdf'];

    public function folder(?string $requested): string
    {
        $folder = strtolower(trim((string) $requested));

        return in_array($folder, config('media.folders'), true) ? $folder : 'uploads';
    }

    /**
     * Validates by content (finfo), stores under a random name, records the asset and
     * builds a thumbnail. Identical bytes already in the library are reused instead.
     *
     * @return array{asset: MediaAsset, duplicate: bool}
     */
    public function store(UploadedFile $file, array $attrs = []): array
    {
        $mime = (string) $file->getMimeType();
        if (! isset(self::MIMES[$mime])) {
            throw ValidationException::withMessages(['file' => "This file type ({$mime}) is not allowed. Use JPG, PNG, WebP, GIF, MP4, WebM, MP3, WAV, OGG or PDF."]);
        }
        [$kind, $ext] = self::MIMES[$mime];

        $maxKb = config("media.max_kb.{$kind}", 10240);
        if ($file->getSize() > $maxKb * 1024) {
            throw ValidationException::withMessages(['file' => ucfirst($kind).' files must be '.round($maxKb / 1024).' MB or smaller.']);
        }

        $dimensions = null;
        if ($kind === 'image') {
            $dimensions = @getimagesize($file->getRealPath());
            if (! $dimensions) {
                throw ValidationException::withMessages(['file' => 'This image could not be read. It may be corrupt.']);
            }
        }

        $hash = sha1_file($file->getRealPath());
        $existing = MediaAsset::query()->where('hash', $hash)->first();
        if ($existing) {
            return ['asset' => $existing, 'duplicate' => true];
        }

        $folder = $this->folder($attrs['folder'] ?? null);
        $dir = $folder.'/'.now()->format('Y/m');
        $path = $file->storeAs($dir, Str::random(32).'.'.$ext, 'public');
        if (! $path) {
            throw ValidationException::withMessages(['file' => 'The file could not be saved. Please try again.']);
        }

        $original = (string) $file->getClientOriginalName();
        $asset = MediaAsset::create([
            'name' => $this->displayName($original) ?: basename($path),
            'original_name' => Str::limit($original, 250, ''),
            'path' => $path,
            'url' => url(Storage::disk('public')->url($path)),
            'disk' => 'public',
            'source' => MediaAsset::SOURCE_UPLOAD,
            'mime' => $mime,
            'kind' => $kind,
            'size' => $file->getSize(),
            'hash' => $hash,
            'width' => $dimensions[0] ?? null,
            'height' => $dimensions[1] ?? null,
            'alt' => $attrs['alt'] ?? null,
            'folder' => $folder,
            'tags' => $attrs['tags'] ?? [],
            'theme_id' => $attrs['theme_id'] ?? null,
            'invitation_id' => $attrs['invitation_id'] ?? null,
            'uploaded_by' => $attrs['uploaded_by'] ?? null,
            'customer_id' => $attrs['customer_id'] ?? null,
        ]);

        if ($kind === 'image') {
            $this->thumbnail($asset);
        }

        return ['asset' => $asset->fresh(), 'duplicate' => false];
    }

    /** Swaps the bytes of an uploaded asset while keeping its id; the URL changes. */
    public function replace(MediaAsset $asset, UploadedFile $file): MediaAsset
    {
        if ($asset->isSiteAsset()) {
            throw ValidationException::withMessages(['file' => 'Site assets ship with the website build and cannot be replaced here.']);
        }
        $mime = (string) $file->getMimeType();
        if (! isset(self::MIMES[$mime])) {
            throw ValidationException::withMessages(['file' => "This file type ({$mime}) is not allowed."]);
        }
        [$kind, $ext] = self::MIMES[$mime];
        $dims = $kind === 'image' ? @getimagesize($file->getRealPath()) : null;

        $old = [$asset->path, $asset->thumb_path];
        $path = $file->storeAs(dirname($asset->path), Str::random(32).'.'.$ext, 'public');
        $asset->update([
            'path' => $path,
            'url' => url(Storage::disk('public')->url($path)),
            'mime' => $mime,
            'kind' => $kind,
            'size' => $file->getSize(),
            'hash' => sha1_file($file->getRealPath()),
            'width' => $dims[0] ?? null,
            'height' => $dims[1] ?? null,
            'thumb_path' => null,
        ]);
        Storage::disk('public')->delete(array_filter($old));
        if ($kind === 'image') {
            $this->thumbnail($asset);
        }

        return $asset->fresh();
    }

    public function delete(MediaAsset $asset): void
    {
        if ($asset->thumb_path) {
            Storage::disk('public')->delete($asset->thumb_path);
        }
        if (! $asset->isSiteAsset()) {
            Storage::disk($asset->disk)->delete($asset->path);
        }
        $asset->delete();
    }

    public function absolutePath(MediaAsset $asset): ?string
    {
        if ($asset->isSiteAsset()) {
            $root = realpath((string) config('media.site_root'));
            $full = $root ? realpath($root.DIRECTORY_SEPARATOR.str_replace('/', DIRECTORY_SEPARATOR, $asset->path)) : false;

            return $full && str_starts_with($full, $root) ? $full : null;
        }

        $full = Storage::disk($asset->disk)->path($asset->path);

        return is_file($full) ? $full : null;
    }

    /** Writes a WebP thumbnail (max thumb_width wide) next to the public disk's thumbs/ tree. */
    public function thumbnail(MediaAsset $asset): bool
    {
        $source = $this->absolutePath($asset);
        if (! $source || ! function_exists('imagecreatetruecolor')) {
            return false;
        }

        try {
            $img = match ($asset->mime) {
                'image/jpeg' => @imagecreatefromjpeg($source),
                'image/png' => @imagecreatefrompng($source),
                'image/webp' => @imagecreatefromwebp($source),
                'image/gif' => @imagecreatefromgif($source),
                default => false,
            };
            if (! $img) {
                return false;
            }

            $w = imagesx($img);
            $h = imagesy($img);
            $tw = min($w, (int) config('media.thumb_width', 480));
            $th = max(1, (int) round($h * ($tw / max(1, $w))));
            $thumb = imagecreatetruecolor($tw, $th);
            imagealphablending($thumb, false);
            imagesavealpha($thumb, true);
            imagefilledrectangle($thumb, 0, 0, $tw, $th, imagecolorallocatealpha($thumb, 0, 0, 0, 127));
            imagecopyresampled($thumb, $img, 0, 0, 0, 0, $tw, $th, $w, $h);

            $rel = 'thumbs/'.($asset->isSiteAsset() ? 'site/' : '').preg_replace('/\.[a-z0-9]+$/i', '', $asset->path).'.webp';
            $abs = Storage::disk('public')->path($rel);
            @mkdir(dirname($abs), 0775, true);
            $ok = imagewebp($thumb, $abs, 78);
            imagedestroy($img);
            imagedestroy($thumb);

            if ($ok) {
                $asset->forceFill(['thumb_path' => $rel])->save();
            }

            return $ok;
        } catch (\Throwable) {
            return false;
        }
    }

    public function displayName(string $original): string
    {
        $base = pathinfo($original, PATHINFO_FILENAME);
        $clean = trim(preg_replace('/[^\pL\pN \-_.()]+/u', ' ', $base) ?? '');

        return Str::limit(preg_replace('/\s+/', ' ', $clean) ?? '', 120, '');
    }

    public static function kindForMime(?string $mime): string
    {
        return self::MIMES[(string) $mime][0] ?? (str_starts_with((string) $mime, 'image/') ? 'image' : 'document');
    }
}
