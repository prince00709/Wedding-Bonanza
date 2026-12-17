import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Icon } from '../ui/Icon'
import { toast } from '../ui/feedback'
import { Avatar, Badge, Card, DescList, EmptyState, ErrorState, Field, PageHeader, Pagination, Select, Skeleton, Tabs } from '../ui/kit'
import { DateFilter, FilterBar, FilterSelect } from '../ui/filters'
import { DataTable, type Column } from '../ui/DataTable'
import { apiError, getData, getList, send } from '../lib/http'
import { ago, dateTime, titleCase } from '../lib/format'
import { useListState, useResource } from '../lib/hooks'
import { usePermissions } from '../shell/nav'
import { useAuthStore } from '../../store/authStore'

type Tab = 'account' | 'team' | 'activity' | 'site'

interface TeamMember {
  id: number
  name: string
  role: string
}

interface AuditRow {
  id: number
  action: string
  subject_type: string | null
  subject_id: number | null
  meta: Record<string, unknown> | null
  ip: string | null
  user: { id: number; name: string; email: string } | null
  created_at: string
}

const PERMISSIONS: { key: string; label: string; detail: string }[] = [
  { key: 'sales', label: 'Sales', detail: 'Orders, payments, refunds and coupons' },
  { key: 'customers', label: 'Customers', detail: 'Customer accounts and their history' },
  { key: 'support', label: 'Support', detail: 'The support inbox and replies' },
  { key: 'invitations', label: 'Invitations', detail: 'Create, edit and publish invitations' },
  { key: 'catalog', label: 'Catalogue', detail: 'Themes, designs, prices and add-ons' },
  { key: 'content', label: 'Content', detail: 'Media library, marketing site and login page' },
  { key: 'audit', label: 'Activity log', detail: 'Everything the team has changed' },
]

const ROLES: { key: string; label: string; perms: string[] | 'all' }[] = [
  { key: 'super_admin', label: 'Super admin', perms: 'all' },
  { key: 'admin', label: 'Admin', perms: ['sales', 'customers', 'catalog', 'content', 'invitations', 'support', 'audit'] },
  { key: 'sales', label: 'Sales', perms: ['sales', 'customers', 'support'] },
  { key: 'editor', label: 'Editor', perms: ['catalog', 'content', 'invitations'] },
  { key: 'support', label: 'Support', perms: ['customers', 'support', 'invitations'] },
]

const AREAS: { value: string; label: string }[] = [
  { value: 'auth.', label: 'Sign-ins' },
  { value: 'order.', label: 'Orders' },
  { value: 'customer.', label: 'Customers' },
  { value: 'coupon.', label: 'Coupons' },
  { value: 'design.', label: 'Designs & pricing' },
  { value: 'addon.', label: 'Add-ons' },
  { value: 'invitation.', label: 'Invitations' },
  { value: 'theme.', label: 'Themes' },
  { value: 'media.', label: 'Media' },
  { value: 'site.', label: 'Marketing site' },
  { value: 'login.', label: 'Login page' },
  { value: 'support.', label: 'Support' },
]

const ACTIONS: Record<string, string> = {
  'auth.login': 'Signed in',
  'auth.login_failed': 'Failed sign-in attempt',
  'auth.logout': 'Signed out',
  'auth.password_reset': 'Reset their password',
  'auth.password_reset_requested': 'Requested a password reset',
  'order.manual_approved': 'Approved a manual payment',
  'order.manual_rejected': 'Rejected a manual payment',
  'order.refunded': 'Refunded an order',
  'order.cancelled': 'Cancelled an order',
  'order.note': 'Updated an order note',
  'order.invoice': 'Downloaded an invoice',
  'site.publish': 'Published the marketing site',
  'site.rollback': 'Restored a marketing site version',
  'site.sections.update': 'Saved marketing site copy',
  'site.settings.update': 'Saved marketing site settings',
  'login.appearance.update': 'Saved the login page draft',
  'login.appearance.publish': 'Published the login page',
  'login.appearance.rollback': 'Restored a login page version',
  'login.appearance.reset': 'Reset the login page draft',
  'invitation.publish': 'Published an invitation',
  'invitation.rollback': 'Restored an invitation version',
  'invitation.duplicate': 'Duplicated an invitation',
  'invitation.delete': 'Deleted an invitation',
  'invitation.theme.assign': 'Changed an invitation’s design',
  'theme.create': 'Created a theme',
  'theme.update': 'Updated a theme',
  'theme.clone': 'Cloned a theme',
  'theme.delete': 'Deleted a theme',
  'design.commerce_update': 'Changed design pricing',
  'addon.delete': 'Deleted an add-on',
  'coupon.delete': 'Deleted a coupon',
  'media.upload': 'Uploaded media',
  'media.update': 'Edited media details',
  'media.replace': 'Replaced a media file',
  'media.delete': 'Deleted media',
  'media.sync': 'Synced the media library',
  'support.update': 'Updated a ticket',
  'support.note': 'Added an internal note',
  'support.bulk': 'Updated tickets in bulk',
}

function describe(action: string) {
  if (ACTIONS[action]) return ACTIONS[action]
  const [area, ...rest] = action.split('.')
  const verb = rest.join(' ').replace(/_/g, ' ')
  if (verb.startsWith('export')) return `Exported ${area}s`
  if (verb.startsWith('bulk')) return `Bulk ${verb.replace(/^bulk\s*/, '') || 'update'} on ${area}s`
  return titleCase(`${area} ${verb}`.trim())
}

function areaOf(action: string) {
  return AREAS.find((a) => action.startsWith(a.value))?.label ?? titleCase(action.split('.')[0])
}

export function SettingsPage() {
  const { can } = usePermissions()
  const list = useListState<'tab'>({ tab: 'account' }, ['tab'])
  const tabs: { value: Tab; label: string }[] = [
    { value: 'account', label: 'Your account' },
    { value: 'team', label: 'Team & roles' },
    ...(can('audit') ? [{ value: 'activity' as const, label: 'Activity log' }] : []),
    ...(can('content') ? [{ value: 'site' as const, label: 'Site' }] : []),
  ]
  const tab = (tabs.some((t) => t.value === list.get('tab')) ? list.get('tab') : 'account') as Tab

  return (
    <div className="a-page">
      <PageHeader title="Settings" description="Your account, who can do what, and a record of every change made in the studio." />
      <Tabs<Tab> label="Settings sections" value={tab} onChange={(v) => list.set({ tab: v, action: null, user_id: null, from: null, to: null })} items={tabs} />
      {tab === 'account' ? <AccountPanel /> : tab === 'team' ? <TeamPanel /> : tab === 'activity' ? <ActivityPanel list={list} /> : <SitePanel />}
    </div>
  )
}

function AccountPanel() {
  const { user, logout } = useAuthStore()
  const expires = localStorage.getItem('wb_admin_token_expires_at')
  const role = ROLES.find((r) => r.key === user?.role)
  const perms = user?.permissions ?? []
  return (
    <div className="a-settings">
      <Card title="Profile">
        <div className="a-settings__who">
          <Avatar name={user?.name} size={48} />
          <span className="a-settings__name">
            <strong>{user?.name}</strong>
            <small>{user?.email}</small>
          </span>
          <Badge tone="gold" dot={false}>
            {role?.label ?? titleCase(user?.role)}
          </Badge>
        </div>
        <DescList
          items={[
            ['Session', expires ? `Ends ${dateTime(expires)}` : 'Active'],
            [
              'Password',
              <>
                Use <Link to="/admin/forgot-password">Forgot password</Link> to get a reset link by email.
              </>,
            ],
          ]}
        />
        <div className="a-settings__actions">
          <button type="button" className="a-btn a-btn--secondary" onClick={() => void logout()}>
            <Icon name="logout" />
            Sign out
          </button>
        </div>
      </Card>

      <Card title="What you can do" description="Set by your role. Sections you can’t open are hidden from the menu.">
        <ul className="a-perm-list">
          {PERMISSIONS.map((p) => {
            const on = perms.includes(p.key)
            return (
              <li key={p.key} className={on ? 'is-on' : ''}>
                <Icon name={on ? 'check' : 'lock'} />
                <span>
                  <strong>{p.label}</strong>
                  <small>{p.detail}</small>
                </span>
              </li>
            )
          })}
        </ul>
        <p className="a-settings__note">Need more access? Ask a super admin to change your role.</p>
      </Card>
    </div>
  )
}

function TeamPanel() {
  const { can } = usePermissions()
  const canList = can('sales', 'support')
  const team = useResource((signal) => (canList ? getData<TeamMember[]>('/admin/team', {}, signal) : Promise.resolve([])), [canList])
  const me = useAuthStore((s) => s.user)

  return (
    <div className="a-stack a-stack--lg">
      <Card title="Roles" description="What each role can open. Super admins can also see the whole team." flush>
        <div className="a-table-wrap">
          <table className="a-table a-matrix">
            <caption className="a-sr">What each role can do</caption>
            <thead>
              <tr>
                <th scope="col">Role</th>
                {PERMISSIONS.map((p) => (
                  <th key={p.key} scope="col" title={p.detail}>
                    {p.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ROLES.map((r) => (
                <tr key={r.key} className={r.key === me?.role ? 'is-active' : ''}>
                  <th scope="row">
                    {r.label}
                    {r.key === me?.role && <small> · you</small>}
                  </th>
                  {PERMISSIONS.map((p) => {
                    const yes = r.perms === 'all' || r.perms.includes(p.key)
                    return (
                      <td key={p.key} aria-label={yes ? 'Allowed' : 'Not allowed'}>
                        {yes ? <Icon name="check" className="a-matrix__yes" /> : <span className="a-faint">—</span>}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {canList && (
        <Card title="Team" description={team.data ? `${team.data.length} ${team.data.length === 1 ? 'person' : 'people'} can sign in to the studio.` : undefined} flush>
          {team.error ? (
            <ErrorState message={team.error} onRetry={team.reload} />
          ) : !team.data ? (
            <div className="a-stack" style={{ padding: '1rem' }}>
              {Array.from({ length: 3 }, (_, i) => (
                <Skeleton key={i} h={40} r={8} />
              ))}
            </div>
          ) : (
            <ul className="a-team">
              {team.data.map((m) => (
                <li key={m.id}>
                  <Avatar name={m.name} size={32} />
                  <strong>
                    {m.name}
                    {m.id === me?.id && <small className="a-faint"> · you</small>}
                  </strong>
                  <Badge tone="muted" dot={false}>
                    {ROLES.find((r) => r.key === m.role)?.label ?? titleCase(m.role)}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
    </div>
  )
}

function ActivityPanel({ list }: { list: ReturnType<typeof useListState<'tab'>> }) {
  const res = useResource((signal) => getList<AuditRow>('/admin/audit-logs', list.query, signal), [list.key])
  const team = useResource((signal) => getData<TeamMember[]>('/admin/team', {}, signal), [])
  const meta = res.data?.meta
  const active = ['action', 'user_id', 'from', 'to'].filter((k) => list.get(k)).length

  const columns: Column<AuditRow>[] = [
    {
      key: 'what',
      header: 'Change',
      primary: true,
      render: (r) => (
        <span className="a-cell__text">
          <strong>{describe(r.action)}</strong>
          <small>
            {areaOf(r.action)}
            {r.subject_type && r.subject_id ? ` · ${r.subject_type.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase()} #${r.subject_id}` : ''}
            {summarise(r.meta)}
          </small>
        </span>
      ),
    },
    {
      key: 'who',
      header: 'By',
      render: (r) =>
        r.user ? (
          <span className="a-cell">
            <Avatar name={r.user.name} size={26} />
            <span className="a-cell__text">
              <strong>{r.user.name}</strong>
            </span>
          </span>
        ) : (
          <span className="a-faint">System</span>
        ),
    },
    { key: 'ip', header: 'IP address', hideOnMobile: true, render: (r) => <span className="a-mono a-faint">{r.ip || '—'}</span> },
    {
      key: 'when',
      header: 'When',
      align: 'end',
      render: (r) => (
        <span className="a-nowrap a-faint" title={dateTime(r.created_at)}>
          {ago(r.created_at)}
        </span>
      ),
    },
  ]

  return (
    <div className="a-stack">
      <FilterBar active={active} onClear={() => list.clear(['action', 'user_id', 'from', 'to'])}>
        <FilterSelect label="Area" value={list.get('action')} onChange={(v) => list.set({ action: v })} options={AREAS} />
        <FilterSelect label="Person" value={list.get('user_id')} onChange={(v) => list.set({ user_id: v })} options={(team.data ?? []).map((m) => ({ value: String(m.id), label: m.name }))} />
        <DateFilter label="Date" from={list.get('from')} to={list.get('to')} onChange={(from, to) => list.set({ from, to })} />
      </FilterBar>
      <DataTable
        caption="Activity log"
        columns={columns}
        rows={res.data?.data}
        rowKey={(r) => r.id}
        loading={res.loading}
        initial={res.initial}
        error={res.error}
        onRetry={res.reload}
        empty={
          <EmptyState icon="clock" title={active ? 'No activity matches these filters' : 'No activity yet'}>
            {active ? 'Try a wider date range or another area.' : 'Sign-ins, publishes, refunds and other changes appear here as the team works.'}
          </EmptyState>
        }
      />
      {meta && meta.total > 0 && (
        <Pagination
          page={meta.page}
          lastPage={meta.last_page}
          total={meta.total}
          from={meta.from ?? 0}
          to={meta.to ?? 0}
          perPage={meta.per_page}
          onPage={(page) => list.set({ page }, { keepPage: true })}
          onPerPage={(per_page) => list.set({ per_page })}
          perPageOptions={[40, 100]}
        />
      )}
    </div>
  )
}

function summarise(meta: Record<string, unknown> | null) {
  if (!meta) return ''
  const parts = Object.entries(meta)
    .filter(([, v]) => v !== '' && v !== 0 && v !== false && (typeof v === 'string' || typeof v === 'number' || v === true))
    .slice(0, 3)
    .map(([k, v]) => `${k.replace(/_/g, ' ')} ${v}`)
  return parts.length ? ` · ${parts.join(', ')}` : ''
}

interface SiteSettings {
  settings: { active_theme_id: number | null }
}

function SitePanel() {
  const res = useResource((signal) => getData<SiteSettings>('/admin/site', {}, signal), [])
  const themes = useResource((signal) => getList<{ id: number; name: string; status: string }>('/admin/themes', { per_page: 100 }, signal), [])
  const [themeId, setThemeId] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (res.data) setThemeId(String(res.data.settings.active_theme_id ?? ''))
  }, [res.data])

  const saved = String(res.data?.settings.active_theme_id ?? '')

  const save = async () => {
    setSaving(true)
    try {
      await send('put', '/admin/site/settings', { active_theme_id: Number(themeId) || null })
      toast.success('Site theme saved')
      res.reload()
    } catch (e) {
      toast.error('Could not save', apiError(e, 'Please try again.'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="a-settings">
      <Card title="Marketing site theme">
        {res.error ? (
          <ErrorState message={res.error} onRetry={res.reload} />
        ) : !res.data || !themes.data ? (
          <Skeleton h={40} r={8} />
        ) : (
          <div className="a-stack">
            <Field label="Theme" hint="The theme the public site reports as its own, used by theme-aware sections. Edit the home page copy in Marketing site.">
              <Select value={themeId} placeholder="None" options={themes.data.data.map((t) => ({ value: String(t.id), label: t.status === 'published' ? t.name : `${t.name} (draft)` }))} onChange={(e) => setThemeId(e.target.value)} />
            </Field>
            <div className="a-row">
              <button type="button" className="a-btn a-btn--primary" disabled={saving || themeId === saved} onClick={() => void save()}>
                {saving ? 'Saving…' : 'Save'}
              </button>
              <Link to="/admin/marketing" className="a-btn a-btn--ghost">
                Open Marketing site
              </Link>
            </div>
          </div>
        )}
      </Card>

      <Card title="Media delivery">
        <p className="a-settings__note">
          Files can carry their own CDN address. Open a file in the <Link to="/admin/media">Media library</Link> and set its CDN URL; invitations and the marketing site then load it from there instead of this server.
        </p>
      </Card>
    </div>
  )
}
