<!doctype html>
<html>
<head>
<meta charset="utf-8">
<title>Invoice {{ $order->number }}</title>
<style>
  @page { margin: 40px 44px 56px; }
  body { font-family: 'DejaVu Sans', sans-serif; font-size: 10px; color: #1f1714; }
  .brand { font-size: 18px; color: #4a0e1f; font-weight: bold; }
  .muted { color: #6b5a4e; }
  .top { width: 100%; margin-bottom: 26px; }
  .top td { vertical-align: top; }
  .title { font-size: 22px; color: #4a0e1f; text-align: right; letter-spacing: 1px; }
  .status { display: inline-block; padding: 2px 8px; border-radius: 9px; font-size: 9px; background: #f3ead9; color: #8f6a35; }
  .status.ok { background: #e3f1e7; color: #2f6b45; }
  .status.bad { background: #f7e1e1; color: #9b2c2c; }
  .parties { width: 100%; margin-bottom: 22px; }
  .parties td { vertical-align: top; width: 50%; }
  h3 { font-size: 8.5px; letter-spacing: 1.2px; text-transform: uppercase; color: #8f6a35; margin: 0 0 5px; }
  table.items { width: 100%; border-collapse: collapse; }
  table.items th { text-align: left; border-bottom: 2px solid #4a0e1f; padding: 6px 4px; font-size: 9px; }
  table.items td { padding: 7px 4px; border-bottom: 1px solid #eadfd4; }
  .num { text-align: right; white-space: nowrap; }
  .totals { width: 46%; margin-left: 54%; margin-top: 12px; border-collapse: collapse; }
  .totals td { padding: 4px; }
  .totals .grand td { border-top: 2px solid #4a0e1f; font-size: 12px; font-weight: bold; padding-top: 7px; }
  .pay { margin-top: 26px; }
  .pay table { width: 100%; border-collapse: collapse; }
  .pay td, .pay th { padding: 4px; border-bottom: 1px solid #eadfd4; text-align: left; font-size: 9px; }
  .foot { position: fixed; bottom: -30px; left: 0; right: 0; text-align: center; color: #6b5a4e; font-size: 8px; }
</style>
</head>
<body>
@php
  $m = fn ($minor) => $order->currency.' '.number_format(($minor ?? 0) / 100, 2);
  $tone = in_array($order->status, ['paid', 'fulfilled']) ? 'ok' : (in_array($order->status, ['payment_failed', 'cancelled', 'refunded']) ? 'bad' : '');
@endphp
  <table class="top">
    <tr>
      <td>
        <div class="brand">Wedding Bonanza</div>
        <div class="muted">Digital wedding invitations</div>
        <div class="muted">{{ $company['email'] }}</div>
      </td>
      <td>
        <div class="title">INVOICE</div>
        <div style="text-align:right">
          <strong>{{ $order->number }}</strong><br>
          <span class="muted">Issued {{ ($order->placed_at ?? $order->created_at)?->format('d M Y') }}</span><br>
          <span class="status {{ $tone }}">{{ $statusLabel }}</span>
        </div>
      </td>
    </tr>
  </table>

  <table class="parties">
    <tr>
      <td>
        <h3>Billed to</h3>
        <strong>{{ $order->customer?->name ?? 'Customer' }}</strong><br>
        {{ $order->customer?->email }}<br>
        @if ($order->customer?->phone){{ $order->customer->phone }}@endif
      </td>
      <td>
        <h3>Order</h3>
        Design: {{ $order->design?->name ?? '—' }}<br>
        @if ($order->paid_at)Paid: {{ $order->paid_at->format('d M Y, H:i') }}<br>@endif
        @if ($order->coupon_code)Coupon: {{ $order->coupon_code }}@endif
      </td>
    </tr>
  </table>

  <table class="items">
    <thead><tr><th>Item</th><th class="num">Unit price</th><th class="num">Qty</th><th class="num">Amount</th></tr></thead>
    <tbody>
      @foreach ($order->items as $item)
        <tr>
          <td>{{ $item->name }}</td>
          <td class="num">{{ $m($item->unit_price) }}</td>
          <td class="num">{{ $item->quantity }}</td>
          <td class="num">{{ $m($item->total) }}</td>
        </tr>
      @endforeach
    </tbody>
  </table>

  <table class="totals">
    <tr><td>Subtotal</td><td class="num">{{ $m($order->subtotal) }}</td></tr>
    @if ($order->discount_total)
      <tr><td>Discount {{ $order->coupon_code }}</td><td class="num">−{{ $m($order->discount_total) }}</td></tr>
    @endif
    <tr class="grand"><td>Total</td><td class="num">{{ $m($order->total) }}</td></tr>
  </table>

  @if ($order->payments->isNotEmpty())
    <div class="pay">
      <h3>Payments</h3>
      <table>
        <tr><th>Date</th><th>Method</th><th>Reference</th><th>Status</th><th class="num">Amount</th></tr>
        @foreach ($order->payments as $p)
          <tr>
            <td>{{ ($p->paid_at ?? $p->created_at)?->format('d M Y') }}</td>
            <td>{{ ucfirst($p->gateway) }}{{ $p->method ? ' · '.$p->method : '' }}</td>
            <td>{{ $p->gateway_txn_id ?? $p->payer_reference ?? '—' }}</td>
            <td>{{ ucfirst($p->status) }}</td>
            <td class="num">{{ $m($p->amount) }}</td>
          </tr>
        @endforeach
      </table>
    </div>
  @endif

  <div class="foot">Thank you for celebrating with Wedding Bonanza. This invoice was generated electronically and is valid without a signature.</div>
</body>
</html>
