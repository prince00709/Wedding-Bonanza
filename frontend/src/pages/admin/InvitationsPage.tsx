import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { createInvitation, deleteInvitation, fetchInvitations } from '../../lib/api'

interface InviteRow {
  id: number
  title: string
  slug: string
  status: string
  wedding_date?: string
}

export function InvitationsPage() {
  const [items, setItems] = useState<InviteRow[]>([])
  const [title, setTitle] = useState('')
  const [loading, setLoading] = useState(false)

  const reload = async () => {
    const data = await fetchInvitations()
    setItems(data)
  }

  useEffect(() => {
    void reload()
  }, [])

  const onCreate = async (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    setLoading(true)
    try {
      await createInvitation({ title, status: 'draft' })
      setTitle('')
      await reload()
    } finally {
      setLoading(false)
    }
  }

  const onDelete = async (id: number) => {
    if (!confirm('Delete this invitation?')) return
    await deleteInvitation(id)
    await reload()
  }

  return (
    <div className="admin-page">
      <header>
        <h1>Invitations</h1>
      </header>
      <form className="inline-form" onSubmit={onCreate}>
        <input
          placeholder="New invitation title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
        />
        <button className="gold-btn" disabled={loading}>
          Create
        </button>
      </form>
      <div className="table-list">
        {items.map((item) => (
          <article key={item.id}>
            <div>
              <h3>{item.title}</h3>
              <p>
                /invite/{item.slug} · {item.status}
                {item.wedding_date
                  ? ` · ${new Date(item.wedding_date).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })}`
                  : ''}
              </p>
            </div>
            <div className="row-actions">
              <Link to={`/invite/${item.slug}`} target="_blank">
                Preview
              </Link>
              <Link to={`/admin/invitations/${item.id}`}>Edit</Link>
              <button type="button" onClick={() => void onDelete(item.id)}>
                Delete
              </button>
            </div>
          </article>
        ))}
      </div>
    </div>
  )
}
