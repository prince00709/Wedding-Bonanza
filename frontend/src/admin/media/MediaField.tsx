import { useId, useRef, useState, type ReactNode } from 'react'
import { Icon } from '../ui/Icon'
import { apiError } from '../lib/http'
import { MediaPicker } from './MediaPicker'
import { ACCEPT, studioUpload, validateFile, type MediaAsset, type MediaKind } from './media'

function isImageUrl(url: string) {
  return /\.(jpe?g|png|webp|gif|avif)(\?|$)/i.test(url) || url.startsWith('blob:')
}

/**
 * Form control for any image/audio slot: shows the current file, opens the central
 * MediaPicker to choose or upload, and can fall back to a pasted URL.
 * `uploadOnly` swaps the library for a direct upload (people without library access).
 */
export function MediaField({
  label,
  hint,
  value,
  onChange,
  kinds = ['image'],
  folder,
  aspect = '16 / 10',
  allowUrl = true,
  uploadOnly,
  optional,
  error,
  compact,
}: {
  label: ReactNode
  hint?: ReactNode
  value: string | null | undefined
  onChange: (url: string, asset: MediaAsset | null) => void
  kinds?: MediaKind[]
  folder?: string
  aspect?: string
  allowUrl?: boolean
  uploadOnly?: boolean
  optional?: boolean
  error?: string | null
  compact?: boolean
}) {
  const [open, setOpen] = useState(false)
  const [editingUrl, setEditingUrl] = useState(false)
  const [progress, setProgress] = useState<number | null>(null)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const id = useId()
  const url = value || ''
  const isAudio = kinds.length === 1 && kinds[0] === 'audio'
  const uploading = progress !== null

  const choose = () => (uploadOnly ? fileRef.current?.click() : setOpen(true))

  const upload = async (file: File) => {
    const invalid = validateFile(file, kinds)
    if (invalid) {
      setUploadError(invalid)
      return
    }
    setUploadError(null)
    setProgress(0)
    try {
      const res = await studioUpload(file, { folder, onProgress: setProgress })
      onChange(res.asset ? res.asset.cdn_url || res.asset.url : res.url, res.asset ?? null)
    } catch (e) {
      setUploadError(apiError(e, 'Upload failed. Please try again.'))
    } finally {
      setProgress(null)
    }
  }

  const message = error || uploadError

  return (
    <div className={`a-field a-mfield${compact ? ' a-mfield--compact' : ''}${message ? ' has-error' : ''}`}>
      <span className="a-field__label" id={`${id}-label`}>
        {label}
        {optional && <em>Optional</em>}
      </span>

      <div className="a-mfield__box" aria-labelledby={`${id}-label`} aria-busy={uploading || undefined}>
        <div className="a-mfield__preview" style={{ aspectRatio: compact ? '1' : aspect }}>
          {uploading ? (
            <span className="a-mfield__progress" role="status">
              <span className="a-skel" aria-hidden />
              <small>Uploading… {progress}%</small>
            </span>
          ) : url && !isAudio && isImageUrl(url) ? (
            <img src={url} alt="" />
          ) : url && isAudio ? (
            <audio src={url} controls preload="none" />
          ) : url ? (
            <span className="a-mfield__file">
              <Icon name="file" />
            </span>
          ) : (
            <button type="button" className="a-mfield__empty" onClick={choose}>
              <Icon name={isAudio ? 'music' : 'media'} />
              <span>{uploadOnly ? (isAudio ? 'Upload audio' : 'Upload image') : isAudio ? 'Choose audio' : 'Choose image'}</span>
            </button>
          )}
        </div>
        <div className="a-mfield__actions">
          <button type="button" className="a-btn a-btn--secondary a-btn--sm" disabled={uploading} onClick={choose}>
            <Icon name={uploadOnly ? 'upload' : url ? 'refresh' : 'plus'} />
            {url ? 'Replace' : uploadOnly ? 'Upload' : 'Choose'}
          </button>
          {allowUrl && (
            <button type="button" className="a-btn a-btn--ghost a-btn--sm" aria-expanded={editingUrl} onClick={() => setEditingUrl((v) => !v)}>
              <Icon name="link" />
              URL
            </button>
          )}
          {url && !uploading && (
            <button type="button" className="a-btn a-btn--danger-ghost a-btn--sm" onClick={() => onChange('', null)}>
              <Icon name="trash" />
              Remove
            </button>
          )}
        </div>
      </div>

      {editingUrl && (
        <input className="a-input" value={url} placeholder="https://… or /invitation/…" onChange={(e) => onChange(e.target.value, null)} aria-label={`${typeof label === 'string' ? label : 'Media'} URL`} />
      )}
      {message ? <span className="a-field__error">{message}</span> : hint ? <span className="a-field__hint">{hint}</span> : null}

      {uploadOnly ? (
        <input
          ref={fileRef}
          type="file"
          hidden
          accept={kinds.flatMap((k) => ACCEPT[k]).join(',')}
          onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (file) void upload(file)
          }}
        />
      ) : (
        <MediaPicker
          open={open}
          onClose={() => setOpen(false)}
          kinds={kinds}
          folder={folder}
          title={typeof label === 'string' ? `Choose ${label.toLowerCase()}` : undefined}
          onSelect={([asset]) => {
            if (asset) onChange(asset.cdn_url || asset.url, asset)
          }}
        />
      )}
    </div>
  )
}
