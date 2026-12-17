import { api } from './api'

export interface Design {
  id: number
  slug: string
  name: string
  tagline: string | null
  description: string | null
  category: string | null
  price: number
  compare_at_price: number | null
  currency: string
  is_purchasable: boolean
  featured: boolean
  includes: string[]
  art: { cover?: string; scene?: string; card?: string }
  preview_image: string | null
  demo_slug: string | null
}

export interface Addon {
  key: string
  name: string
  description: string | null
  price: number
}

export interface Quote {
  design: Design
  lines: { type: string; key: string; name: string; unit_price: number; quantity: number; total: number }[]
  currency: string
  subtotal: number
  discount_total: number
  total: number
  coupon: { code: string } | null
  coupon_error: string | null
}

export interface ManualInstructions {
  bkash_number: string | null
  bank_details: string | null
  reference?: string
  amount?: number
  currency?: string
}

export interface CheckoutOptions {
  addons: Addon[]
  gateways: { key: string; label: string }[]
  manual: ManualInstructions
}

export interface Payment {
  id: number
  gateway: string
  status: string
  amount: number
  method: string | null
  payer_reference: string | null
  gateway_txn_id: string | null
  failure_reason: string | null
  paid_at: string | null
  created_at: string | null
}

export interface Order {
  id: number
  number: string
  status: string
  currency: string
  subtotal: number
  discount_total: number
  total: number
  coupon_code: string | null
  design: { slug: string; name: string } | null
  items: { type: string; name: string; unit_price: number; quantity: number; total: number }[]
  payments: Payment[]
  invitation: { id: number; slug: string; lifecycle: string } | null
  customer: Customer | null
  notes: string | null
  placed_at: string | null
  paid_at: string | null
}

export interface Customer {
  id: number
  name: string
  email: string
  phone: string | null
  email_verified: boolean
  created_at: string | null
  status?: string
}

export interface InvitationCard {
  id: number
  slug: string
  title: string
  names: string | null
  status: string
  lifecycle: string
  wedding_date: string | null
  design: { slug: string; name: string; art?: Design['art'] } | null
  published_at: string | null
  expires_at: string | null
  rsvps_count: number
  url: string
}

export interface InvitationHub extends InvitationCard {
  old_links: string[]
  slug_changes_left: number
  suggested_slug: string
  entitlements: Record<string, unknown> | null
  rsvp_summary: { total: number; attending: number; not_attending: number; maybe: number }
  rsvps: { id: number; guest_name: string; email: string; phone: string | null; attendance: string; guest_count: number; meal_preference: string | null; message: string | null; created_at: string }[]
  views: { day: string; views: number }[]
  email_verified: boolean
}

export type PlaceNext =
  | { redirect_url: string }
  | { instructions: ManualInstructions }
  | { test: true }
  | { paid: true }
  | { existing: true }

/* ——— Formatting ——— */

const takaFormatter = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 })

/** Amounts are stored in poisha (1/100 taka). */
export function money(minor: number | null | undefined, currency = 'BDT') {
  const value = Math.round((minor || 0) / 100)
  return currency === 'BDT' ? `৳${takaFormatter.format(value)}` : `${currency} ${takaFormatter.format(value)}`
}

export function shortDate(iso: string | null | undefined) {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

export const ORDER_STATUS: Record<string, { label: string; tone: 'ok' | 'wait' | 'bad' | 'muted' }> = {
  pending_payment: { label: 'Awaiting payment', tone: 'wait' },
  awaiting_verification: { label: 'Verifying payment', tone: 'wait' },
  payment_failed: { label: 'Payment failed', tone: 'bad' },
  paid: { label: 'Paid', tone: 'ok' },
  fulfilled: { label: 'Ready', tone: 'ok' },
  cancelled: { label: 'Cancelled', tone: 'muted' },
  refunded: { label: 'Refunded', tone: 'muted' },
}

export const LIFECYCLE: Record<string, { label: string; tone: 'ok' | 'wait' | 'bad' | 'muted' }> = {
  provisioned: { label: 'Draft', tone: 'wait' },
  draft: { label: 'Draft', tone: 'wait' },
  live: { label: 'Live', tone: 'ok' },
  paused: { label: 'Paused', tone: 'muted' },
  expired: { label: 'Expired', tone: 'bad' },
  archived: { label: 'Archived', tone: 'muted' },
}

/* ——— Catalogue & checkout ——— */

export async function fetchDesigns(params?: { category?: string; sort?: string }) {
  const { data } = await api.get('/designs', { params })
  return data as { data: Design[]; meta: { categories: string[] } }
}

export async function fetchDesign(slug: string) {
  const { data } = await api.get(`/designs/${slug}`)
  return data.data as Design
}

export async function fetchCheckoutOptions() {
  const { data } = await api.get('/checkout/options')
  return data.data as CheckoutOptions
}

export async function fetchQuote(payload: { design: string; addons: string[]; coupon?: string }) {
  const { data } = await api.post('/checkout/quote', payload)
  return data.data as Quote
}

export async function placeOrder(
  payload: { design: string; addons: string[]; coupon?: string; gateway: string; accept_terms: boolean },
  idempotencyKey: string,
) {
  const { data } = await api.post('/account/checkout', payload, { headers: { 'Idempotency-Key': idempotencyKey } })
  return data.data as { order: Order; next: PlaceNext; payment_id: number | null }
}

export async function retryOrder(number: string, gateway: string) {
  const { data } = await api.post(`/account/orders/${number}/retry`, { gateway })
  return data.data as { order: Order; next: PlaceNext; payment_id: number | null }
}

export async function submitManualProof(number: string, payload: { method: string; reference: string }) {
  const { data } = await api.post(`/account/orders/${number}/manual-proof`, payload)
  return data.data as Order
}

export async function cancelOrder(number: string) {
  const { data } = await api.post(`/account/orders/${number}/cancel`)
  return data.data as Order
}

export async function completeTestPayment(number: string, outcome: 'success' | 'fail') {
  const { data } = await api.post(`/account/orders/${number}/test-complete`, { outcome })
  return data.data as Order
}

export async function sendContact(payload: { name: string; email: string; subject: string; body: string }) {
  const { data } = await api.post('/contact', payload)
  return data.message as string
}

export async function recordInvitationView(slug: string) {
  try {
    await api.post(`/invitations/${slug}/view`)
  } catch {
    /* analytics must never affect the guest */
  }
}

/* ——— Customer account ——— */

export async function customerRegister(payload: { name: string; email: string; phone?: string; password: string; password_confirmation: string }) {
  const { data } = await api.post('/account/register', payload)
  return data.data as { token: string; customer: Customer }
}

export async function customerLogin(payload: { email: string; password: string }) {
  const { data } = await api.post('/account/login', payload)
  return data.data as { token: string; customer: Customer }
}

export async function customerLogout() {
  await api.post('/account/logout')
}

export async function fetchCustomerMe() {
  const { data } = await api.get('/account/me')
  return data.data as Customer
}

export async function updateCustomerProfile(payload: { name: string; phone?: string }) {
  const { data } = await api.put('/account/profile', payload)
  return data.data as Customer
}

export async function updateCustomerPassword(payload: { current_password: string; password: string; password_confirmation: string }) {
  const { data } = await api.put('/account/password', payload)
  return data
}

export async function resendVerification() {
  const { data } = await api.post('/account/email/resend')
  return data.message as string
}

export async function customerForgot(email: string) {
  const { data } = await api.post('/account/password/forgot', { email })
  return data.message as string
}

export async function customerReset(payload: { email: string; token: string; password: string; password_confirmation: string }) {
  const { data } = await api.post('/account/password/reset', payload)
  return data.message as string
}

export async function fetchAccountDashboard() {
  const { data } = await api.get('/account/dashboard')
  return data.data as { customer: Customer; invitations: InvitationCard[]; orders: Order[] }
}

export async function fetchAccountOrders() {
  const { data } = await api.get('/account/orders')
  return data.data as Order[]
}

export async function fetchAccountOrder(number: string) {
  const { data } = await api.get(`/account/orders/${number}`)
  return data.data as Order
}

export async function fetchInvitationHub(id: number) {
  const { data } = await api.get(`/account/invitations/${id}/hub`)
  return data.data as InvitationHub
}

export async function updateInvitationRsvp(id: number, rsvpId: number, payload: { attendance: string; guest_count: number }) {
  const { data } = await api.put(`/account/invitations/${id}/rsvps/${rsvpId}`, payload)
  return data as { message: string }
}

export async function deleteInvitationRsvp(id: number, rsvpId: number) {
  const { data } = await api.delete(`/account/invitations/${id}/rsvps/${rsvpId}`)
  return data as { message: string }
}

export async function changeInvitationSlug(id: number, slug: string) {
  const { data } = await api.put(`/account/invitations/${id}/slug`, { slug })
  return data as { data: { slug: string }; message: string }
}

export async function setInvitationLive(id: number, action: 'publish' | 'pause' | 'resume') {
  const { data } = await api.post(`/account/invitations/${id}/${action}`)
  return data as { data: InvitationCard; message: string }
}

/* ——— Admin commerce ——— */

export async function fetchSalesSummary() {
  const { data } = await api.get('/admin/sales/summary')
  return data.data as {
    revenue_30d: number
    orders_30d: number
    awaiting_verification: number
    customers: number
    open_support: number
    daily: { day: string; orders: number; revenue: number }[]
    top_designs: { name: string; orders: number; revenue: number }[]
  }
}

export async function fetchAdminOrders(params: { status?: string; q?: string; page?: number }) {
  const { data } = await api.get('/admin/orders', { params })
  return data as { data: Order[]; meta: { total: number; page: number; last_page: number } }
}

export async function fetchAdminOrder(number: string) {
  const { data } = await api.get(`/admin/orders/${number}`)
  return data.data as Order & { events: { payment_id: number; type: string; verified: boolean; at: string | null }[] }
}

export async function adminOrderAction(number: string, action: 'approve' | 'reject' | 'refund' | 'cancel', payload: Record<string, unknown> = {}) {
  const { data } = await api.post(`/admin/orders/${number}/${action}`, payload)
  return data.data as Order
}

export async function adminOrderNote(number: string, notes: string) {
  const { data } = await api.put(`/admin/orders/${number}/notes`, { notes })
  return data.data as Order
}

export async function fetchAdminCustomers(params: { q?: string; page?: number }) {
  const { data } = await api.get('/admin/customers', { params })
  return data as { data: (Customer & { orders_count?: number; invitations_count?: number })[]; meta?: { total: number; page: number; last_page: number } }
}

export async function setAdminCustomerStatus(id: number, status: 'active' | 'suspended') {
  const { data } = await api.put(`/admin/customers/${id}/status`, { status })
  return data.data as Customer
}

export interface Coupon {
  id: number
  code: string
  type: 'percent' | 'fixed'
  value: number
  max_discount: number | null
  min_subtotal: number | null
  usage_limit: number | null
  per_customer_limit: number | null
  used_count: number
  starts_at: string | null
  ends_at: string | null
  is_active: boolean
}

export async function fetchAdminCoupons() {
  const { data } = await api.get('/admin/coupons')
  return data.data as Coupon[]
}

export async function saveAdminCoupon(payload: Partial<Coupon>, id?: number) {
  const { data } = id ? await api.put(`/admin/coupons/${id}`, payload) : await api.post('/admin/coupons', payload)
  return data.data as Coupon
}

export async function deleteAdminCoupon(id: number) {
  await api.delete(`/admin/coupons/${id}`)
}

export async function fetchAdminDesigns() {
  const { data } = await api.get('/admin/designs')
  return data.data as (Design & { status: string; sort_order: number })[]
}

export async function saveAdminDesignCommerce(id: number, payload: Record<string, unknown>) {
  const { data } = await api.put(`/admin/designs/${id}/commerce`, payload)
  return data.data as Design
}

export interface SupportMessage {
  id: number
  name: string
  email: string
  subject: string
  body: string
  status: string
  created_at: string
}

export async function fetchAdminSupport(params: { status?: string }) {
  const { data } = await api.get('/admin/support', { params })
  return data.data as SupportMessage[]
}

export async function setAdminSupportStatus(id: number, status: string) {
  const { data } = await api.put(`/admin/support/${id}`, { status })
  return data.data as SupportMessage
}

let designsCache: Promise<Design[]> | null = null

/** Published designs, fetched once per page load and shared by every caller. */
export function loadDesignsOnce() {
  designsCache ??= fetchDesigns()
    .then((r) => r.data)
    .catch(() => {
      designsCache = null
      return []
    })
  return designsCache
}
