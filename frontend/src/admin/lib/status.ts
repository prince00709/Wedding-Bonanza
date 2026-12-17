import type { Tone } from '../ui/kit'
import { CHART } from '../ui/charts'

type Map = Record<string, { label: string; tone: Tone }>

export const ORDER_STATUS: Map = {
  pending_payment: { label: 'Awaiting payment', tone: 'wait' },
  awaiting_verification: { label: 'Verifying payment', tone: 'wait' },
  payment_failed: { label: 'Payment failed', tone: 'bad' },
  paid: { label: 'Paid', tone: 'ok' },
  fulfilled: { label: 'Completed', tone: 'ok' },
  cancelled: { label: 'Cancelled', tone: 'muted' },
  refunded: { label: 'Refunded', tone: 'muted' },
}

export const ORDER_STATUS_COLOR: Record<string, string> = {
  fulfilled: CHART.ok,
  paid: '#5f9a72',
  awaiting_verification: CHART.wait,
  pending_payment: '#d9b26a',
  payment_failed: CHART.bad,
  cancelled: CHART.muted,
  refunded: '#c9bfb6',
}

export const PAYMENT_STATUS: Map = {
  initiated: { label: 'Started', tone: 'muted' },
  pending: { label: 'Pending', tone: 'wait' },
  succeeded: { label: 'Succeeded', tone: 'ok' },
  failed: { label: 'Failed', tone: 'bad' },
  cancelled: { label: 'Cancelled', tone: 'muted' },
  refunded: { label: 'Refunded', tone: 'muted' },
}

export const INVITATION_STATUS: Map = {
  draft: { label: 'Draft', tone: 'wait' },
  published: { label: 'Published', tone: 'ok' },
  archived: { label: 'Archived', tone: 'muted' },
}

export const LIFECYCLE: Map = {
  provisioned: { label: 'Provisioned', tone: 'info' },
  live: { label: 'Live', tone: 'ok' },
  paused: { label: 'Paused', tone: 'wait' },
  expired: { label: 'Expired', tone: 'muted' },
  archived: { label: 'Archived', tone: 'muted' },
}

export const TICKET_STATUS: Map = {
  open: { label: 'Open', tone: 'info' },
  pending: { label: 'Pending', tone: 'wait' },
  resolved: { label: 'Resolved', tone: 'ok' },
  closed: { label: 'Closed', tone: 'muted' },
}

export const PRIORITY: Map = {
  low: { label: 'Low', tone: 'muted' },
  normal: { label: 'Normal', tone: 'info' },
  high: { label: 'High', tone: 'wait' },
  urgent: { label: 'Urgent', tone: 'bad' },
}

export const COUPON_STATE: Map = {
  active: { label: 'Active', tone: 'ok' },
  scheduled: { label: 'Scheduled', tone: 'info' },
  expired: { label: 'Expired', tone: 'muted' },
  exhausted: { label: 'Used up', tone: 'wait' },
  inactive: { label: 'Paused', tone: 'muted' },
}

export const CUSTOMER_STATUS: Map = {
  active: { label: 'Active', tone: 'ok' },
  suspended: { label: 'Suspended', tone: 'bad' },
}

export const THEME_STATUS: Map = {
  published: { label: 'Published', tone: 'ok' },
  draft: { label: 'Draft', tone: 'wait' },
  archived: { label: 'Archived', tone: 'muted' },
}

export function statusOf(map: Map, key: string | null | undefined) {
  return (key && map[key]) || { label: key ? key.replace(/_/g, ' ') : '—', tone: 'muted' as Tone }
}

export const GATEWAY_LABEL: Record<string, string> = {
  sslcommerz: 'SSLCommerz',
  bkash: 'bKash',
  nagad: 'Nagad',
  manual: 'Manual transfer',
  manual_bkash: 'bKash (manual)',
  manual_nagad: 'Nagad (manual)',
  bank: 'Bank transfer',
  test: 'Test gateway',
}

export function gatewayLabel(key: string | null | undefined) {
  if (!key) return '—'
  return GATEWAY_LABEL[key] ?? key.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase())
}
