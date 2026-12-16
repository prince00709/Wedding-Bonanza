import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { apiError } from '../../lib/api'
import { fetchAccountOrders, updateCustomerPassword, updateCustomerProfile, type Order } from '../../lib/commerce'
import { useCustomerStore } from '../../store/customerStore'
import { usePageMeta } from '../../site/usePageMeta'
import { OrderRows } from './AccountDashboard'

export function AccountOrders() {
  usePageMeta('Your orders', undefined, { noindex: true })
  const [orders, setOrders] = useState<Order[] | null>(null)

  useEffect(() => {
    fetchAccountOrders()
      .then(setOrders)
      .catch(() => setOrders([]))
  }, [])

  if (!orders) return <div className="skeleton" aria-busy="true" />

  return orders.length ? (
    <section className="glass">
      <div className="glass__head">
        <h2>Orders</h2>
        <p>Select an order to see its receipt or finish paying.</p>
      </div>
      <OrderRows orders={orders} />
    </section>
  ) : (
    <div className="glass empty">
      <h2>No orders yet</h2>
      <p>When you buy a design, its receipt appears here.</p>
      <Link to="/themes" className="site-btn site-btn--gold">
        Browse designs
      </Link>
    </div>
  )
}

export function AccountProfile() {
  usePageMeta('Profile', undefined, { noindex: true })
  const customer = useCustomerStore((s) => s.customer)
  const setCustomer = useCustomerStore((s) => s.setCustomer)
  const [profileMsg, setProfileMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [passMsg, setPassMsg] = useState<{ ok: boolean; text: string } | null>(null)

  const saveProfile = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    try {
      setCustomer(await updateCustomerProfile({ name: String(fd.get('name')), phone: String(fd.get('phone') || '') || undefined }))
      setProfileMsg({ ok: true, text: 'Profile saved.' })
    } catch (err) {
      setProfileMsg({ ok: false, text: apiError(err) })
    }
  }

  const savePassword = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = e.currentTarget
    const fd = new FormData(form)
    try {
      await updateCustomerPassword({
        current_password: String(fd.get('current_password')),
        password: String(fd.get('password')),
        password_confirmation: String(fd.get('password_confirmation')),
      })
      form.reset()
      setPassMsg({ ok: true, text: 'Password updated.' })
    } catch (err) {
      setPassMsg({ ok: false, text: apiError(err) })
    }
  }

  if (!customer) return null

  return (
    <div className="pt-cols">
      <form className="glass" onSubmit={saveProfile}>
        <div className="glass__head">
          <h2>Profile</h2>
        </div>
        <label className="field">
          Name
          <input name="name" defaultValue={customer.name} required maxLength={120} autoComplete="name" />
        </label>
        <label className="field">
          Email
          <input value={customer.email} disabled readOnly />
          <small>{customer.email_verified ? 'Confirmed' : 'Not confirmed yet'}. Contact us to change your email.</small>
        </label>
        <label className="field">
          Phone
          <input name="phone" type="tel" defaultValue={customer.phone || ''} maxLength={32} autoComplete="tel" />
        </label>
        {profileMsg && <p className={profileMsg.ok ? 'notice notice--ok' : 'form-error'}>{profileMsg.text}</p>}
        <div className="form-actions">
          <button className="site-btn site-btn--gold">Save profile</button>
        </div>
      </form>

      <form className="glass" onSubmit={savePassword}>
        <div className="glass__head">
          <h2>Password</h2>
        </div>
        <label className="field">
          Current password
          <input name="current_password" type="password" required autoComplete="current-password" />
        </label>
        <label className="field">
          New password
          <input name="password" type="password" required minLength={8} autoComplete="new-password" />
        </label>
        <label className="field">
          Confirm new password
          <input name="password_confirmation" type="password" required minLength={8} autoComplete="new-password" />
        </label>
        {passMsg && <p className={passMsg.ok ? 'notice notice--ok' : 'form-error'}>{passMsg.text}</p>}
        <div className="form-actions">
          <button className="site-btn site-btn--line">Update password</button>
        </div>
      </form>
    </div>
  )
}
