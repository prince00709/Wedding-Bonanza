import { useEffect, useState } from 'react'
import { Icon } from './Icon'
import { Modal } from './overlay'
import { Badge, EmptyState, Field, Input } from './kit'
import { ago, dateTime } from '../lib/format'

export interface PublishedVersion {
  id: number
  label: string | null
  created_at: string | null
  author: string | null
}

export function VersionList({
  versions,
  liveId,
  onRestore,
  emptyBody,
}: {
  versions: PublishedVersion[]
  liveId: number | null
  onRestore: (v: PublishedVersion) => void
  emptyBody: string
}) {
  if (versions.length === 0) {
    return (
      <EmptyState icon="layers" title="Nothing published yet">
        {emptyBody}
      </EmptyState>
    )
  }
  return (
    <ol className="a-versions">
      {versions.map((v) => (
        <li key={v.id} className="a-versions__item">
          <div className="a-versions__text">
            <strong>
              {v.label || `Version ${v.id}`}
              {v.id === liveId && <Badge tone="ok">Live</Badge>}
            </strong>
            <small title={dateTime(v.created_at)}>
              {ago(v.created_at)}
              {v.author ? ` by ${v.author}` : ''}
            </small>
          </div>
          {v.id !== liveId && (
            <button type="button" className="a-btn a-btn--secondary a-btn--sm" onClick={() => onRestore(v)}>
              <Icon name="refresh" />
              Restore
            </button>
          )}
        </li>
      ))}
    </ol>
  )
}

export function PublishModal({
  open,
  title,
  busy,
  dirty,
  onClose,
  onPublish,
}: {
  open: boolean
  title: string
  busy: boolean
  dirty: boolean
  onClose: () => void
  onPublish: (label: string) => void
}) {
  const [label, setLabel] = useState('')
  useEffect(() => {
    if (open) setLabel('')
  }, [open])
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <>
          <button type="button" className="a-btn a-btn--ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="a-btn a-btn--primary" disabled={busy} onClick={() => onPublish(label)}>
            {busy ? 'Publishing…' : dirty ? 'Save and publish' : 'Publish'}
          </button>
        </>
      }
    >
      <div className="a-stack">
        <p className="a-muted">Visitors see this version straight away. The current live version stays in Versions, so you can restore it later.</p>
        <Field label="Version note" optional hint="Helps you find this version later, for example “Eid campaign copy”.">
          <Input value={label} maxLength={120} autoFocus onChange={(e) => setLabel(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && !busy && onPublish(label)} />
        </Field>
      </div>
    </Modal>
  )
}
