<!doctype html>
<html>
<head>
<meta charset="utf-8">
<title>{{ $title }}</title>
<style>
  @page { margin: 28px 28px 44px; }
  body { font-family: 'DejaVu Sans', sans-serif; font-size: 9px; color: #1f1714; }
  .head { border-bottom: 2px solid #4a0e1f; padding-bottom: 8px; margin-bottom: 10px; }
  .brand { font-size: 9px; letter-spacing: 1.5px; text-transform: uppercase; color: #8f6a35; }
  h1 { font-size: 16px; margin: 3px 0 2px; color: #4a0e1f; }
  .meta { color: #6b5a4e; font-size: 8.5px; }
  table { width: 100%; border-collapse: collapse; }
  thead { display: table-header-group; }
  tr { page-break-inside: avoid; }
  th { background: #4a0e1f; color: #fff; text-align: left; padding: 5px 6px; font-size: 8.5px; }
  td { padding: 4px 6px; border-bottom: 1px solid #eadfd4; vertical-align: top; }
  tbody tr:nth-child(even) td { background: #faf6f0; }
  .num { text-align: right; white-space: nowrap; }
  .empty { padding: 24px; text-align: center; color: #6b5a4e; }
  .foot { margin-top: 8px; color: #6b5a4e; font-size: 8px; }
</style>
</head>
<body>
  <div class="head">
    <div class="brand">Wedding Bonanza Studio</div>
    <h1>{{ $title }}</h1>
    <div class="meta">Generated {{ $generated }} · {{ count($rows) }} {{ \Illuminate\Support\Str::plural('record', count($rows)) }}</div>
    @foreach ($filters as $f)
      <div class="meta">{{ $f }}</div>
    @endforeach
  </div>
  <table>
    <thead>
      <tr>
        @foreach ($columns as $c)
          <th class="{{ $c['num'] ? 'num' : '' }}">{{ $c['label'] }}</th>
        @endforeach
      </tr>
    </thead>
    <tbody>
      @forelse ($rows as $row)
        <tr>
          @foreach ($row as $cell)
            <td class="{{ $cell['num'] ? 'num' : '' }}">{{ $cell['value'] }}</td>
          @endforeach
        </tr>
      @empty
        <tr><td class="empty" colspan="{{ count($columns) }}">No records match these filters.</td></tr>
      @endforelse
    </tbody>
  </table>
  <div class="foot">Confidential. Contains customer data; handle according to the privacy policy.</div>
</body>
</html>
