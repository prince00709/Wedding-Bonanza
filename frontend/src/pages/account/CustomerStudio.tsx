import { Link, Navigate, useLocation, useParams } from 'react-router-dom'
import { InvitationEditorPage } from '../admin/InvitationEditorPage'
import { useCustomerStore } from '../../store/customerStore'
import { usePageMeta } from '../../site/usePageMeta'
import { useCustomerGuard } from './AccountLayout'
import '../admin/studio.css'

/** The admin invitation studio, scoped to one invitation the signed-in customer owns. */
export function CustomerStudio() {
  usePageMeta('Studio', undefined, { noindex: true })
  const { id = '' } = useParams()
  const location = useLocation()
  const { checked, signedIn } = useCustomerGuard()
  const customer = useCustomerStore((s) => s.customer)

  if (checked && !signedIn) {
    return <Navigate to={`/account/login?next=${encodeURIComponent(location.pathname)}`} replace />
  }

  return (
    <div className="studio studio--customer">
      <div className="studio-main">
        <header className="studio-top">
          <Link to="/account" className="studio-top__brand">
            Wedding Bonanza
          </Link>
          <p className="studio-top__crumb">
            <span>Your invitation</span>
            <span aria-hidden>/</span>
            <strong>Studio</strong>
          </p>
          <div className="studio-top__actions">
            <Link to={`/account/invitations/${id}`} className="studio-btn studio-btn--gold">
              Done · Share
            </Link>
            {customer && <span className="studio-top__who">{customer.name}</span>}
          </div>
        </header>
        <main className="studio-canvas">{checked ? <InvitationEditorPage scope="account" /> : <div className="studio-loading" aria-busy="true" />}</main>
      </div>
    </div>
  )
}
