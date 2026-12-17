<?php

namespace App\Services\Export;

use Dompdf\Dompdf;
use Dompdf\Options as PdfOptions;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;
use OpenSpout\Common\Entity\Cell;
use OpenSpout\Common\Entity\Row;
use OpenSpout\Common\Entity\Style\Style;
use OpenSpout\Writer\CSV\Writer as CsvWriter;
use OpenSpout\Writer\XLSX\Options as XlsxOptions;
use OpenSpout\Writer\XLSX\Writer as XlsxWriter;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Streams admin reports as XLSX/CSV (row by row, constant memory) or renders
 * a paginated PDF. Column types: text, number, money (minor units), date, datetime.
 */
class Exporter
{
    public const FORMATS = ['xlsx', 'csv', 'pdf'];

    public const PDF_ROW_LIMIT = 5000;

    /**
     * @param  array<string, array{0: string, 1?: string}>  $columns  key => [label, type]
     * @param  callable(mixed): array<string, mixed>  $map
     * @param  list<string>  $filters  human-readable filter summary lines
     */
    public function download(string $format, string $title, array $columns, Builder $query, callable $map, array $filters = []): Response
    {
        $format = in_array($format, self::FORMATS, true) ? $format : 'xlsx';
        $filename = Str::slug($title).'-'.now()->format('Ymd-His').'.'.$format;

        if ($format === 'pdf') {
            $count = (clone $query)->toBase()->getCountForPagination();
            if ($count > self::PDF_ROW_LIMIT) {
                return response()->json([
                    'message' => "This report has {$count} rows. PDF is limited to ".self::PDF_ROW_LIMIT.' rows; narrow the filters or export to Excel.',
                ], 422);
            }

            return $this->pdf($title, $columns, $query, $map, $filters, $filename);
        }

        return new StreamedResponse(function () use ($format, $title, $columns, $query, $map, $filters) {
            $format === 'csv'
                ? $this->streamCsv($columns, $query, $map)
                : $this->streamXlsx($title, $columns, $query, $map, $filters);
        }, 200, [
            'Content-Type' => $format === 'csv'
                ? 'text/csv; charset=UTF-8'
                : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'Content-Disposition' => 'attachment; filename="'.$filename.'"',
            'Cache-Control' => 'no-store, private',
            'X-Accel-Buffering' => 'no',
        ]);
    }

    private function streamXlsx(string $title, array $columns, Builder $query, callable $map, array $filters): void
    {
        $options = new XlsxOptions;
        $i = 1;
        foreach ($columns as $col) {
            $label = $col[0];
            $options->setColumnWidth(match ($col[1] ?? 'text') {
                'money', 'number' => 14,
                'date' => 13,
                'datetime' => 18,
                default => max(14, min(40, strlen($label) + 8)),
            }, $i++);
        }

        $writer = new XlsxWriter($options);
        $writer->openToFile('php://output');
        $writer->getCurrentSheet()->setName(Str::limit(preg_replace('/[\\\\\/?*\[\]:]/', '', $title), 28, ''));

        $writer->addRow(Row::fromValues([$title], (new Style)->setFontBold()->setFontSize(14)));
        $writer->addRow(Row::fromValues(['Generated '.now()->format('d M Y, H:i').($filters ? ' · '.implode(' · ', $filters) : '')], (new Style)->setFontItalic()->setFontColor('6B5A4E')));
        $writer->addRow(Row::fromValues([]));
        $writer->addRow(Row::fromValues(
            array_map(fn ($c) => $c[0], array_values($columns)),
            (new Style)->setFontBold()->setFontColor('FFFFFF')->setBackgroundColor('4A0E1F'),
        ));

        $styles = [
            'money' => (new Style)->setFormat('#,##0.00'),
            'number' => (new Style)->setFormat('#,##0'),
            'date' => (new Style)->setFormat('yyyy-mm-dd'),
            'datetime' => (new Style)->setFormat('yyyy-mm-dd hh:mm'),
        ];

        foreach ($query->lazy(500) as $model) {
            $row = $map($model);
            $cells = [];
            foreach ($columns as $key => $col) {
                $type = $col[1] ?? 'text';
                $cells[] = Cell::fromValue($this->cellValue($row[$key] ?? null, $type), $styles[$type] ?? null);
            }
            $writer->addRow(new Row($cells));
        }

        $writer->close();
    }

    private function streamCsv(array $columns, Builder $query, callable $map): void
    {
        $writer = new CsvWriter;
        $writer->openToFile('php://output');
        $writer->addRow(Row::fromValues(array_map(fn ($c) => $c[0], array_values($columns))));
        foreach ($query->lazy(500) as $model) {
            $row = $map($model);
            $values = [];
            foreach ($columns as $key => $col) {
                $values[] = $this->textValue($row[$key] ?? null, $col[1] ?? 'text');
            }
            $writer->addRow(Row::fromValues($values));
        }
        $writer->close();
    }

    private function pdf(string $title, array $columns, Builder $query, callable $map, array $filters, string $filename): Response
    {
        $rows = [];
        foreach ($query->lazy(500) as $model) {
            $row = $map($model);
            $cells = [];
            foreach ($columns as $key => $col) {
                $cells[] = ['value' => $this->textValue($row[$key] ?? null, $col[1] ?? 'text'), 'num' => in_array($col[1] ?? 'text', ['money', 'number'], true)];
            }
            $rows[] = $cells;
        }

        $html = view('exports.report', [
            'title' => $title,
            'generated' => now()->format('d M Y, H:i'),
            'filters' => $filters,
            'columns' => array_map(fn ($c) => ['label' => $c[0], 'num' => in_array($c[1] ?? 'text', ['money', 'number'], true)], array_values($columns)),
            'rows' => $rows,
        ])->render();

        return $this->renderPdf($html, $filename, count($columns) > 6 ? 'landscape' : 'portrait');
    }

    public function renderPdf(string $html, string $filename, string $orientation = 'portrait'): Response
    {
        $options = new PdfOptions;
        $options->set('isRemoteEnabled', false);
        $options->set('isPhpEnabled', false);
        $options->set('defaultFont', 'DejaVu Sans');
        $options->set('chroot', resource_path('views'));

        $pdf = new Dompdf($options);
        $pdf->loadHtml($html, 'UTF-8');
        $pdf->setPaper('A4', $orientation);
        $pdf->render();
        $canvas = $pdf->getCanvas();
        $font = $pdf->getFontMetrics()->getFont('DejaVu Sans');
        $canvas->page_text($canvas->get_width() - 110, $canvas->get_height() - 28, 'Page {PAGE_NUM} of {PAGE_COUNT}', $font, 8, [0.42, 0.35, 0.31]);

        return response($pdf->output(), 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'attachment; filename="'.$filename.'"',
            'Cache-Control' => 'no-store, private',
        ]);
    }

    private function cellValue(mixed $value, string $type): mixed
    {
        if ($value === null || $value === '') {
            return null;
        }

        return match ($type) {
            'money' => round(((int) $value) / 100, 2),
            'number' => is_numeric($value) ? $value + 0 : (string) $value,
            'date', 'datetime' => $value instanceof \DateTimeInterface ? \DateTimeImmutable::createFromInterface($value) : (Carbon::parse((string) $value)->toDateTimeImmutable()),
            default => is_bool($value) ? ($value ? 'Yes' : 'No') : (string) $value,
        };
    }

    private function textValue(mixed $value, string $type): string
    {
        if ($value === null || $value === '') {
            return '';
        }

        return match ($type) {
            'money' => 'BDT '.number_format(((int) $value) / 100, 2),
            'number' => is_numeric($value) ? number_format($value + 0) : (string) $value,
            'date' => Carbon::parse($value)->format('Y-m-d'),
            'datetime' => Carbon::parse($value)->format('Y-m-d H:i'),
            default => is_bool($value) ? ($value ? 'Yes' : 'No') : (string) $value,
        };
    }
}
