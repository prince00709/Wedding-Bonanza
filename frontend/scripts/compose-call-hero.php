<?php
/**
 * Composite couple cutout over mandap stage.
 * Outputs mobile (1080x1920) and 4K (2160x3840) JPEGs.
 */

$couplePath = $argv[1] ?? null;
$stagePath = $argv[2] ?? null;
$outDir = $argv[3] ?? null;

if (!$couplePath || !$stagePath || !$outDir) {
    fwrite(STDERR, "Usage: php compose-call-hero.php <couple> <stage> <outdir>\n");
    exit(1);
}

function isBg(array $rgb): bool
{
    [$r, $g, $b] = $rgb;
    $avg = ($r + $g + $b) / 3.0;
    $dRG = abs($r - $g);
    $dGB = abs($g - $b);
    $dRB = abs($r - $b);
    // Checkerboard = near-neutral greys including dark/black squares
    if ($dRG <= 16 && $dGB <= 16 && $dRB <= 16 && $avg <= 252) {
        return true;
    }
    return false;
}

function loadTrueColor(string $path)
{
    $info = getimagesize($path);
    if (!$info) {
        throw new RuntimeException("Cannot read $path");
    }
    $img = match ($info['mime']) {
        'image/jpeg' => imagecreatefromjpeg($path),
        'image/png' => imagecreatefrompng($path),
        'image/webp' => function_exists('imagecreatefromwebp') ? imagecreatefromwebp($path) : null,
        default => null,
    };
    if (!$img) {
        throw new RuntimeException("Unsupported image: $path");
    }
    imagealphablending($img, false);
    imagesavealpha($img, true);
    return [$img, $info[0], $info[1]];
}

function keyCouple(string $path)
{
    [$src, $w, $h] = loadTrueColor($path);
    $out = imagecreatetruecolor($w, $h);
    imagealphablending($out, false);
    imagesavealpha($out, true);
    $transparent = imagecolorallocatealpha($out, 0, 0, 0, 127);
    imagefilledrectangle($out, 0, 0, $w, $h, $transparent);

    $mask = array_fill(0, $h, array_fill(0, $w, false));
    for ($y = 0; $y < $h; $y++) {
        for ($x = 0; $x < $w; $x++) {
            $rgb = imagecolorat($src, $x, $y);
            $r = ($rgb >> 16) & 0xFF;
            $g = ($rgb >> 8) & 0xFF;
            $b = $rgb & 0xFF;
            $mask[$y][$x] = isBg([$r, $g, $b]);
        }
    }

    $visited = array_fill(0, $h, array_fill(0, $w, false));
    $queue = [];
    for ($x = 0; $x < $w; $x++) {
        $queue[] = [$x, 0];
        $queue[] = [$x, $h - 1];
    }
    for ($y = 0; $y < $h; $y++) {
        $queue[] = [0, $y];
        $queue[] = [$w - 1, $y];
    }

    $qi = 0;
    while ($qi < count($queue)) {
        [$x, $y] = $queue[$qi++];
        if ($x < 0 || $y < 0 || $x >= $w || $y >= $h || $visited[$y][$x]) {
            continue;
        }
        $visited[$y][$x] = true;
        if (!$mask[$y][$x]) {
            continue;
        }
        $queue[] = [$x + 1, $y];
        $queue[] = [$x - 1, $y];
        $queue[] = [$x, $y + 1];
        $queue[] = [$x, $y - 1];
    }

    for ($y = 0; $y < $h; $y++) {
        for ($x = 0; $x < $w; $x++) {
            $rgb = imagecolorat($src, $x, $y);
            $r = ($rgb >> 16) & 0xFF;
            $g = ($rgb >> 8) & 0xFF;
            $b = $rgb & 0xFF;
            if ($visited[$y][$x] && $mask[$y][$x]) {
                imagesetpixel($out, $x, $y, $transparent);
            } else {
                $col = imagecolorallocatealpha($out, $r, $g, $b, 0);
                imagesetpixel($out, $x, $y, $col);
            }
        }
    }

    // fringe cleanup
    for ($pass = 0; $pass < 3; $pass++) {
        for ($y = 1; $y < $h - 1; $y++) {
            for ($x = 1; $x < $w - 1; $x++) {
                $c = imagecolorat($out, $x, $y);
                $a = ($c >> 24) & 0x7F;
                if ($a === 127) {
                    continue;
                }
                $r = ($c >> 16) & 0xFF;
                $g = ($c >> 8) & 0xFF;
                $b = $c & 0xFF;
                $transN = 0;
                foreach ([[1, 0], [-1, 0], [0, 1], [0, -1]] as [$dx, $dy]) {
                    $n = imagecolorat($out, $x + $dx, $y + $dy);
                    if ((($n >> 24) & 0x7F) === 127) {
                        $transN++;
                    }
                }
                if ($transN >= 2 && isBg([$r, $g, $b])) {
                    imagesetpixel($out, $x, $y, $transparent);
                }
            }
        }
    }

    imagedestroy($src);
    return [$out, $w, $h];
}

function compose($stagePath, $couple, int $W, int $H, string $outPath): void
{
    [$stage, $sw, $sh] = loadTrueColor($stagePath);
    $canvas = imagecreatetruecolor($W, $H);
    imagecopyresampled($canvas, $stage, 0, 0, 0, 0, $W, $H, $sw, $sh);
    imagedestroy($stage);

    imagealphablending($canvas, true);
    [$cw, $ch] = [imagesx($couple), imagesy($couple)];
    $targetW = (int) round($W * 0.80);
    $targetH = (int) round($ch * ($targetW / $cw));
    $dx = (int) round(($W - $targetW) / 2);
    $dy = (int) round($H - $targetH + $H * 0.015);
    if ($dy < (int) round($H * 0.20)) {
        $dy = (int) round($H * 0.20);
    }

    $scaled = imagecreatetruecolor($targetW, $targetH);
    imagealphablending($scaled, false);
    imagesavealpha($scaled, true);
    $t = imagecolorallocatealpha($scaled, 0, 0, 0, 127);
    imagefilledrectangle($scaled, 0, 0, $targetW, $targetH, $t);
    imagealphablending($scaled, true);
    imagecopyresampled($scaled, $couple, 0, 0, 0, 0, $targetW, $targetH, $cw, $ch);

    imagecopy($canvas, $scaled, $dx, $dy, 0, 0, $targetW, $targetH);
    imagedestroy($scaled);

    // soft warm grade
    imagefilter($canvas, IMG_FILTER_BRIGHTNESS, 4);
    imagefilter($canvas, IMG_FILTER_CONTRAST, -4);

    imagejpeg($canvas, $outPath, 92);
    imagedestroy($canvas);
}

[$couple, $cw, $ch] = keyCouple($couplePath);
imagepng($couple, rtrim($outDir, '/\\') . DIRECTORY_SEPARATOR . 'couple-cutout.png');
echo "Cutout saved {$cw}x{$ch}\n";

compose($stagePath, $couple, 1080, 1920, rtrim($outDir, '/\\') . DIRECTORY_SEPARATOR . 'call-hero-mobile.jpg');
echo "Mobile saved\n";
compose($stagePath, $couple, 2160, 3840, rtrim($outDir, '/\\') . DIRECTORY_SEPARATOR . 'call-hero-4k.jpg');
echo "4K saved\n";

imagedestroy($couple);
