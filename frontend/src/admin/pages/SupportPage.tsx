import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Icon } from '../ui/Icon'
import { Menu } from '../ui/overlay'
import { confirm, toast } from '../ui/feedback'
import { Avatar, Badge, Checkbox, EmptyState, ErrorState, PageHeader, Pagination, Select, Skeleton, Tabs, Textarea } from '../ui/kit'
import { BulkBar, DateFilter, ExportMenu, FilterBar, FilterSelect, SearchInput } from '../ui/filters'
import { apiError, getData, getList, send, type ListMeta } from '../lib/http'
import { ago, bytes, dateTime, money, num } from '../lib/format'
import { useListState, useResource, useSelection } from '../lib/hooks'
import { ORDER_STATUS, PRIORITY, TICKET_STATUS, statusOf } from '../lib/status'
import { useBreadcrumb } from '../shell/nav'
import { MediaPicker } from '../media/MediaPicker'
import type { MediaAsset } from '../media/media'
import { useAuthStore } from '../../store/authStore'

interface Ticket {
  id: number
  ticket: string
  name: string
  email: string
  subject: string
  body: string
  status: 'open' | 'pending' | 'resolved' | 'closed'
  priority: 'low' | 'normal' | 'high' | 'urgent'
  customer_id: number | null
  assignee: { id: number; name: string } | null
  replies_count: number | null
  last_reply_at: string | null
  created_at: string
}

interface Attachment {
  id: number
  name: string
  url: string
  thumb_url: string | null
  mime: string | null
  size: number | null
}

interface Reply {
  id: number
  body: string
  is_internal: boolean
  emailed: boolean
  attachments: Attachment[]
  author: { id: number; name: string } | null
  created_at: string
}

interface TicketDetail extends Ticket {
  replies: Reply[]
  customer: {
    id: number
    name: string
    email: string
    phone: string | null
    status: string
    orders_count: number
    total_spent: number
    invitations_count: number
    recent_orders: { number: string; status: string; total: number; at: string }[]
  } | null
  other_tickets: { id: number; ticket: string; subject: string; status: string; at: string }[]
}

interface TeamMember {
  id: number
  name: string
  role: string
  can_support: boolean
}

type SupportMeta = ListMeta & { counts?: Record<string, number>; mine?: number; unassigned?: number }

const FILTER_KEYS = ['q', 'priority', 'assigned', 'from', 'to']

const QUEUES = [
  { value: 'open,pending', label: 'Inbox' },
  { value: 'open', label: 'Open' },
  { value: 'pending', label: 'Waiting on customer' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'closed', label: 'Closed' },
  { value: 'all', label: 'All' },
]

export function SupportPage() {
  const list = useListState({ status: 'open,pending', sort: 'created_at', dir: 'desc' }, ['ticket'])
  const res = useResource((signal) => {
    const q = { ...list.query }
    if (q.status === 'all') delete q.status
    return getList<Ticket, SupportMeta>('/admin/support', q, signal)
  }, [list.key])
  const team = useResource((signal) => getData<TeamMember[]>('/admin/team', {}, signal), [])
  const rows = res.data?.data
  const meta = res.data?.meta
  const counts = meta?.counts ?? {}
  const sel = useSelection((rows ?? []).map((r) => r.id))
  const openId = Number(list.get('ticket')) || null
  const status = list.get('status') || 'open,pending'
  const activeFilters = FILTER_KEYS.filter((k) => list.get(k)).length
  const supportTeam = (team.data ?? []).filter((m) => m.can_support)

  const queueCount = (value: string) => (value === 'all' ? counts.all : value.split(',').reduce((s, k) => s + (counts[k] ?? 0), 0))

  const patchRow = (t: Partial<Ticket> & { id: number }) => res.setData((prev) => (prev ? { ...prev, data: prev.data.map((r) => (r.id === t.id ? { ...r, ...t } : r)) } : prev))

  const bulk = async (patch: Record<string, string | number>) => {
    try {
      const out = await send('post', '/admin/support/bulk', { ids: sel.ids, ...patch })
      toast.success(out.message ?? 'Updated')
      sel.clear()
      res.reload()
    } catch (e) {
      toast.error('Bulk update failed', apiError(e))
    }
  }

  const exportParams = { ...list.query, status: status === 'all' ? undefined : status }

  return (
    <div className="a-page a-page--inbox">
      <PageHeader
        title="Support inbox"
        description="Messages from the contact page and customers. Reply by email, keep internal notes, and hand tickets to the right person."
        actions={<ExportMenu url="/admin/support/export" params={exportParams} selectedIds={sel.ids} />}
      />

      <Tabs label="Ticket queue" value={status} onChange={(v) => list.set({ status: v, ticket: null })} items={QUEUES.map((q) => ({ value: q.value, label: q.label, count: queueCount(q.value) }))} />

      <FilterBar
        active={activeFilters}
        onClear={() => list.clear(FILTER_KEYS)}
        trailing={
          <span className="a-row a-row--tight">
            <button type="button" className={`a-chip${list.get('assigned') === 'me' ? ' is-on' : ''}`} aria-pressed={list.get('assigned') === 'me'} onClick={() => list.set({ assigned: list.get('assigned') === 'me' ? null : 'me' })}>
              Mine {meta?.mine ? <span className="a-chip__count">{num(meta.mine)}</span> : null}
            </button>
            <button type="button" className={`a-chip${list.get('assigned') === 'none' ? ' is-on' : ''}`} aria-pressed={list.get('assigned') === 'none'} onClick={() => list.set({ assigned: list.get('assigned') === 'none' ? null : 'none' })}>
              Unassigned {meta?.unassigned ? <span className="a-chip__count">{num(meta.unassigned)}</span> : null}
            </button>
          </span>
        }
      >
        <SearchInput value={list.get('q')} onChange={(v) => list.set({ q: v })} placeholder="Name, email, subject or ticket number" />
        <FilterSelect label="Priority" value={list.get('priority')} onChange={(v) => list.set({ priority: v })} options={Object.entries(PRIORITY).map(([value, p]) => ({ value, label: p.label }))} />
        <FilterSelect label="Assigned" value={/^\d+$/.test(list.get('assigned')) ? list.get('assigned') : ''} onChange={(v) => list.set({ assigned: v })} options={supportTeam.map((m) => ({ value: String(m.id), label: m.name }))} />
        <DateFilter label="Received" from={list.get('from')} to={list.get('to')} onChange={(from, to) => list.set({ from, to })} />
      </FilterBar>

      <BulkBar count={sel.count} onClear={sel.clear}>
        <Menu
          label="Set status"
          triggerClassName="a-btn a-btn--secondary a-btn--sm"
          trigger={
            <>
              Status
              <Icon name="chevronDown" />
            </>
          }
          items={Object.entries(TICKET_STATUS).map(([value, s]) => ({ label: s.label, onSelect: () => void bulk({ status: value }) }))}
        />
        <Menu
          label="Set priority"
          triggerClassName="a-btn a-btn--secondary a-btn--sm"
          trigger={
            <>
              Priority
              <Icon name="chevronDown" />
            </>
          }
          items={Object.entries(PRIORITY).map(([value, p]) => ({ label: p.label, onSelect: () => void bulk({ priority: value }) }))}
        />
        {supportTeam.length > 0 && (
          <Menu
            label="Assign to"
            triggerClassName="a-btn a-btn--secondary a-btn--sm"
            trigger={
              <>
                Assign
                <Icon name="chevronDown" />
              </>
            }
            items={supportTeam.map((m) => ({ label: m.name, onSelect: () => void bulk({ assigned_to: m.id }) }))}
          />
        )}
      </BulkBar>

      <div className={`a-inbox${openId ? ' has-open' : ''}`}>
        <section className="a-inbox__list" aria-label="Tickets">
          {res.error && !rows ? (
            <ErrorState message={res.error} onRetry={res.reload} />
          ) : res.initial ? (
            <div className="a-stack" style={{ padding: '0.75rem' }}>
              {Array.from({ length: 6 }, (_, i) => (
                <Skeleton key={i} h={64} r={10} />
              ))}
            </div>
          ) : !rows?.length ? (
            <EmptyState icon="chat" title={activeFilters ? 'No tickets match' : status.includes('open') ? 'Inbox zero' : 'Nothing here'}>
              {activeFilters ? 'Search by ticket number (T-…), name or email.' : status.includes('open') ? 'Every customer message has been answered. New contact-page messages arrive here.' : 'Tickets move here as their status changes.'}
            </EmptyState>
          ) : (
            <>
              <div className="a-inbox__listhead">
                <Checkbox checked={sel.allSelected} indeterminate={sel.count > 0 && !sel.allSelected} onChange={sel.toggleAll} label="Select all tickets on this page" />
                <span className="a-faint">
                  {num(meta?.total)} {meta?.total === 1 ? 'ticket' : 'tickets'}
                </span>
                <span style={{ flex: 1 }} />
                <Select
                  aria-label="Sort tickets"
                  className="a-input--sm"
                  value={`${list.get('sort')}:${list.get('dir')}`}
                  onChange={(e) => {
                    const [sort, dir] = e.target.value.split(':')
                    list.set({ sort, dir })
                  }}
                  options={[
                    { value: 'created_at:desc', label: 'Newest' },
                    { value: 'created_at:asc', label: 'Oldest' },
                    { value: 'priority:desc', label: 'Priority' },
                    { value: 'last_reply_at:desc', label: 'Last reply' },
                  ]}
                />
              </div>
              <ul className={`a-tickets${res.loading ? ' is-refreshing' : ''}`}>
                {rows.map((t) => {
                  const p = statusOf(PRIORITY, t.priority)
                  return (
                    <li key={t.id} className={`a-ticket${openId === t.id ? ' is-active' : ''}${t.status === 'open' ? ' is-unread' : ''}${sel.selected.has(t.id) ? ' is-selected' : ''}`}>
                      <span className="a-ticket__check">
                        <Checkbox checked={sel.selected.has(t.id)} onChange={() => sel.toggle(t.id)} label={`Select ${t.subject}`} />
                      </span>
                      <button type="button" className="a-ticket__open" onClick={() => list.set({ ticket: t.id }, { keepPage: true })} aria-current={openId === t.id ? 'true' : undefined}>
                        <span className="a-ticket__top">
                          <strong>{t.name}</strong>
                          <time dateTime={t.created_at}>{ago(t.last_reply_at ?? t.created_at)}</time>
                        </span>
                        <span className="a-ticket__subject">{t.subject}</span>
                        <span className="a-ticket__snippet">{t.body}</span>
                        <span className="a-ticket__meta">
                          <span className="a-mono">{t.ticket}</span>
                          {(t.priority === 'high' || t.priority === 'urgent') && <Badge tone={p.tone}>{p.label}</Badge>}
                          {t.status === 'pending' && <Badge tone="wait">Waiting</Badge>}
                          {t.replies_count ? (
                            <span className="a-faint">
                              <Icon name="chat" size={12} /> {t.replies_count}
                            </span>
                          ) : null}
                          {t.assignee && (
                            <span className="a-ticket__assignee" title={`Assigned to ${t.assignee.name}`}>
                              <Avatar name={t.assignee.name} size={18} />
                            </span>
                          )}
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
              {meta && meta.last_page > 1 && <Pagination page={meta.page} lastPage={meta.last_page} total={meta.total} from={meta.from} to={meta.to} onPage={(page) => list.set({ page }, { keepPage: true })} />}
            </>
          )}
        </section>

        <section className="a-inbox__thread" aria-label="Conversation">
          {openId ? (
            <Conversation
              key={openId}
              id={openId}
              team={supportTeam}
              onBack={() => list.set({ ticket: null }, { keepPage: true })}
              onChanged={(t) => {
                patchRow(t)
                res.reload()
              }}
            />
          ) : (
            <EmptyState icon="chat" title="Pick a ticket">
              Choose a conversation on the left to read it and reply. Use the checkboxes to update several at once.
            </EmptyState>
          )}
        </section>
      </div>
    </div>
  )
}

function Conversation({ id, team, onBack, onChanged }: { id: number; team: TeamMember[]; onBack: () => void; onChanged: (t: Partial<Ticket> & { id: number }) => void }) {
  const res = useResource((signal) => getData<TicketDetail>(`/admin/support/${id}`, {}, signal), [id])
  const t = res.data
  const me = useAuthStore((s) => s.user)
  const [mode, setMode] = useState<'reply' | 'note'>('reply')
  const [body, setBody] = useState('')
  const [files, setFiles] = useState<MediaAsset[]>([])
  const [picker, setPicker] = useState(false)
  const [sending, setSending] = useState(false)
  const thread = useRef<HTMLDivElement>(null)
  useBreadcrumb(t?.ticket)

  useEffect(() => {
    const el = thread.current
    if (el) el.scrollTop = el.scrollHeight
  }, [t?.replies.length])

  const update = async (patch: Partial<{ status: string; priority: string; assigned_to: number | null }>) => {
    if (!t) return
    try {
      const out = await send<Ticket>('put', `/admin/support/${t.id}`, patch)
      res.setData((prev) => (prev ? { ...prev, ...out.data } : prev))
      onChanged(out.data)
      toast.success('Ticket updated')
    } catch (e) {
      toast.error('Not updated', apiError(e))
    }
  }

  const submit = async (status?: string) => {
    if (!t || !body.trim()) return
    if (mode === 'reply' && status === 'resolved') {
      const ok = await confirm({ title: 'Send and resolve?', body: `${t.name} gets your reply by email and the ticket moves to Resolved.`, confirmLabel: 'Send and resolve' })
      if (!ok) return
    }
    setSending(true)
    try {
      const out = await send<Reply>('post', `/admin/support/${t.id}/replies`, {
        body: body.trim(),
        is_internal: mode === 'note',
        attachment_ids: files.map((f) => f.id),
        status: status || undefined,
      })
      if (out.message?.includes('could not be sent')) toast.info('Reply saved', out.message)
      else toast.success(mode === 'note' ? 'Note added' : 'Reply sent', mode === 'note' ? undefined : t.email)
      setBody('')
      setFiles([])
      res.reload()
      onChanged({ id: t.id, last_reply_at: new Date().toISOString(), ...(status ? { status: status as Ticket['status'] } : {}) })
    } catch (e) {
      toast.error('Not sent', apiError(e))
    } finally {
      setSending(false)
    }
  }

  if (res.error && !t) return <ErrorState message={res.error} onRetry={res.reload} />
  if (!t)
    return (
      <div className="a-stack" style={{ padding: '1.25rem' }}>
        <Skeleton w="60%" h={22} />
        <Skeleton h={120} r={12} />
        <Skeleton h={80} r={12} />
      </div>
    )

  const s = statusOf(TICKET_STATUS, t.status)

  return (
    <div className="a-convo">
      <header className="a-convo__head">
        <button type="button" className="a-iconbtn a-convo__back" aria-label="Back to tickets" onClick={onBack}>
          <Icon name="chevronLeft" />
        </button>
        <div className="a-convo__title">
          <h2>{t.subject}</h2>
          <p>
            <span className="a-mono">{t.ticket}</span> · {t.name} · {dateTime(t.created_at)}
          </p>
        </div>
        <Badge tone={s.tone}>{s.label}</Badge>
      </header>

      <div className="a-convo__controls">
        <label>
          <span>Status</span>
          <Select value={t.status} onChange={(e) => void update({ status: e.target.value })} options={Object.entries(TICKET_STATUS).map(([value, x]) => ({ value, label: x.label }))} />
        </label>
        <label>
          <span>Priority</span>
          <Select value={t.priority} onChange={(e) => void update({ priority: e.target.value })} options={Object.entries(PRIORITY).map(([value, x]) => ({ value, label: x.label }))} />
        </label>
        <label>
          <span>Assignee</span>
          <Select
            value={t.assignee ? String(t.assignee.id) : ''}
            onChange={(e) => void update({ assigned_to: e.target.value ? Number(e.target.value) : null })}
            options={[{ value: '', label: 'Unassigned' }, ...team.map((m) => ({ value: String(m.id), label: m.id === me?.id ? `${m.name} (you)` : m.name }))]}
          />
        </label>
      </div>

      <div className="a-convo__body">
        <div className="a-convo__thread" ref={thread}>
          <article className="a-msg a-msg--customer">
            <header>
              <Avatar name={t.name} size={28} />
              <strong>{t.name}</strong>
              <a className="a-link" href={`mailto:${t.email}`}>
                {t.email}
              </a>
              <time dateTime={t.created_at}>{ago(t.created_at)}</time>
            </header>
            <p>{t.body}</p>
          </article>
          {t.replies.map((r) => (
            <article key={r.id} className={`a-msg${r.is_internal ? ' a-msg--note' : ' a-msg--staff'}`}>
              <header>
                <Avatar name={r.author?.name ?? 'Studio'} size={28} />
                <strong>{r.author?.name ?? 'Studio'}</strong>
                {r.is_internal ? (
                  <Badge tone="gold" dot={false}>
                    Internal note
                  </Badge>
                ) : r.emailed ? (
                  <span className="a-faint">Emailed</span>
                ) : (
                  <Badge tone="bad" dot={false}>
                    Email not sent
                  </Badge>
                )}
                <time dateTime={r.created_at} title={dateTime(r.created_at)}>
                  {ago(r.created_at)}
                </time>
              </header>
              <p>{r.body}</p>
              {r.attachments.length > 0 && (
                <ul className="a-attach">
                  {r.attachments.map((a) => (
                    <li key={a.id}>
                      <a href={a.url} target="_blank" rel="noreferrer">
                        {a.thumb_url ? <img src={a.thumb_url} alt="" /> : <Icon name="paperclip" />}
                        <span>{a.name}</span>
                        {a.size ? <small>{bytes(a.size)}</small> : null}
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </article>
          ))}
        </div>

        <aside className="a-convo__side" aria-label="Customer">
          <h3>Customer</h3>
          {t.customer ? (
            <div className="a-stack">
              <div className="a-person">
                <Avatar name={t.customer.name} size={36} />
                <span className="a-cell__text">
                  <strong>{t.customer.name}</strong>
                  <small>{t.customer.phone || t.customer.email}</small>
                </span>
              </div>
              <dl className="a-dl a-dl--compact">
                <div>
                  <dt>Spent</dt>
                  <dd className="a-num">{money(t.customer.total_spent)}</dd>
                </div>
                <div>
                  <dt>Orders</dt>
                  <dd className="a-num">{num(t.customer.orders_count)}</dd>
                </div>
                <div>
                  <dt>Invitations</dt>
                  <dd className="a-num">{num(t.customer.invitations_count)}</dd>
                </div>
              </dl>
              {t.customer.status === 'suspended' && <Badge tone="bad">Suspended account</Badge>}
              {t.customer.recent_orders.length > 0 && (
                <ul className="a-side-list">
                  {t.customer.recent_orders.map((o) => (
                    <li key={o.number}>
                      <Link className="a-link a-mono" to={`/admin/orders?order=${encodeURIComponent(o.number)}`}>
                        {o.number}
                      </Link>
                      <Badge tone={statusOf(ORDER_STATUS, o.status).tone}>{statusOf(ORDER_STATUS, o.status).label}</Badge>
                    </li>
                  ))}
                </ul>
              )}
              <Link className="a-btn a-btn--ghost a-btn--sm" to={`/admin/customers?customer=${t.customer.id}`}>
                Open profile
              </Link>
            </div>
          ) : (
            <p className="a-muted">
              No account uses {t.email}. They wrote in from the contact page.
            </p>
          )}
          {t.other_tickets.length > 0 && (
            <>
              <h3>Earlier tickets</h3>
              <ul className="a-side-list">
                {t.other_tickets.map((o) => (
                  <li key={o.id}>
                    <Link className="a-link" to={`/admin/support?ticket=${o.id}&status=all`}>
                      {o.subject}
                    </Link>
                    <small className="a-faint">{ago(o.at)}</small>
                  </li>
                ))}
              </ul>
            </>
          )}
        </aside>
      </div>

      <form
        className={`a-composer${mode === 'note' ? ' is-note' : ''}`}
        onSubmit={(e) => {
          e.preventDefault()
          void submit()
        }}
      >
        <div className="a-composer__tabs" role="tablist" aria-label="Message type">
          <button type="button" role="tab" aria-selected={mode === 'reply'} className={mode === 'reply' ? 'is-active' : ''} onClick={() => setMode('reply')}>
            Reply to {t.name.split(' ')[0]}
          </button>
          <button type="button" role="tab" aria-selected={mode === 'note'} className={mode === 'note' ? 'is-active' : ''} onClick={() => setMode('note')}>
            Internal note
          </button>
        </div>
        <Textarea
          rows={4}
          maxLength={5000}
          value={body}
          aria-label={mode === 'note' ? 'Internal note' : 'Reply'}
          placeholder={mode === 'note' ? 'Only the team sees this.' : `Write to ${t.email}…`}
          onChange={(e) => setBody(e.target.value)}
          onKeyDown={(e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
              e.preventDefault()
              void submit()
            }
          }}
        />
        {files.length > 0 && (
          <ul className="a-attach a-attach--draft">
            {files.map((f) => (
              <li key={f.id}>
                <span>
                  <Icon name="paperclip" />
                  <span>{f.name}</span>
                </span>
                <button type="button" className="a-iconbtn a-iconbtn--sm" aria-label={`Remove ${f.name}`} onClick={() => setFiles((x) => x.filter((y) => y.id !== f.id))}>
                  <Icon name="x" />
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="a-composer__bar">
          <button type="button" className="a-btn a-btn--ghost a-btn--sm" onClick={() => setPicker(true)} disabled={files.length >= 5}>
            <Icon name="paperclip" />
            Attach
          </button>
          <span className="a-faint a-composer__hint">Ctrl + Enter to send</span>
          <span style={{ flex: 1 }} />
          {mode === 'reply' && t.status !== 'resolved' && (
            <button type="button" className="a-btn a-btn--secondary a-btn--sm" disabled={sending || !body.trim()} onClick={() => void submit('resolved')}>
              Send and resolve
            </button>
          )}
          <button type="submit" className="a-btn a-btn--primary a-btn--sm" disabled={sending || !body.trim()}>
            <Icon name={mode === 'note' ? 'note' : 'send'} />
            {sending ? 'Sending…' : mode === 'note' ? 'Add note' : 'Send reply'}
          </button>
        </div>
      </form>

      <MediaPicker
        open={picker}
        onClose={() => setPicker(false)}
        multiple
        kinds={['image', 'document']}
        folder="support"
        title="Attach files"
        selectedIds={files.map((f) => f.id)}
        onSelect={(assets) => {
          setFiles(assets.slice(0, 5))
          setPicker(false)
        }}
      />
    </div>
  )
}
