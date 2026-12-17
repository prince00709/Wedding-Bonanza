import { useCallback, useEffect, useRef, useState } from 'react'
import { Icon } from '../ui/Icon'
import { apiError } from '../lib/http'
import { bytes } from '../lib/format'
import { ACCEPT, MAX_MB, KIND_LABEL, uploadAsset, validateFile, type MediaAsset, type MediaKind } from './media'

interface Job {
  id: number
  file: File
  preview: string | null
  progress: number
  status: 'queued' | 'uploading' | 'done' | 'error'
  error?: string
  asset?: MediaAsset
  duplicate?: boolean
}

let jobSeq = 0

/**
 * Drag-and-drop uploader with per-file progress. Files upload two at a time;
 * every finished asset is reported through onUploaded so callers can select it immediately.
 */
export function Uploader({
  kinds = ['image'],
  folder,
  multiple = true,
  onUploaded,
  compact,
}: {
  kinds?: MediaKind[]
  folder?: string
  multiple?: boolean
  onUploaded?: (asset: MediaAsset) => void
  compact?: boolean
}) {
  const [jobs, setJobs] = useState<Job[]>([])
  const [over, setOver] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const active = useRef(0)
  const onUploadedRef = useRef(onUploaded)
  onUploadedRef.current = onUploaded

  useEffect(() => () => jobs.forEach((j) => j.preview && URL.revokeObjectURL(j.preview)), []) // eslint-disable-line react-hooks/exhaustive-deps

  const patch = (id: number, p: Partial<Job>) => setJobs((all) => all.map((j) => (j.id === id ? { ...j, ...p } : j)))

  const run = useCallback(
    async (job: Job) => {
      active.current += 1
      patch(job.id, { status: 'uploading' })
      try {
        const res = await uploadAsset(job.file, { folder, onProgress: (progress) => patch(job.id, { progress }) })
        patch(job.id, { status: 'done', progress: 100, asset: res.data, duplicate: res.data.duplicate })
        onUploadedRef.current?.(res.data)
      } catch (e) {
        patch(job.id, { status: 'error', error: apiError(e, 'Upload failed.') })
      } finally {
        active.current -= 1
      }
    },
    [folder],
  )

  useEffect(() => {
    const queued = jobs.filter((j) => j.status === 'queued')
    const slots = Math.max(0, 2 - active.current)
    queued.slice(0, slots).forEach((j) => void run(j))
  }, [jobs, run])

  const add = (files: FileList | File[]) => {
    const list = [...files].slice(0, multiple ? 30 : 1)
    const next: Job[] = list.map((file) => {
      const error = validateFile(file, kinds)
      return {
        id: ++jobSeq,
        file,
        preview: !error && file.type.startsWith('image/') ? URL.createObjectURL(file) : null,
        progress: 0,
        status: error ? 'error' : 'queued',
        error: error ?? undefined,
      }
    })
    setJobs((all) => [...next, ...all].slice(0, 60))
  }

  const accept = kinds.flatMap((k) => ACCEPT[k]).join(',')
  const limits = kinds.map((k) => `${KIND_LABEL[k]} up to ${MAX_MB[k]} MB`).join(' · ')

  return (
    <div className={`a-upload${compact ? ' a-upload--compact' : ''}`}>
      <div
        className={`a-drop${over ? ' is-over' : ''}`}
        onDragOver={(e) => {
          e.preventDefault()
          setOver(true)
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault()
          setOver(false)
          if (e.dataTransfer.files.length) add(e.dataTransfer.files)
        }}
      >
        <span className="a-drop__icon">
          <Icon name="upload" />
        </span>
        <p>
          <strong>Drop {multiple ? 'files' : 'a file'} here</strong> or{' '}
          <button type="button" className="a-link-btn" onClick={() => input.current?.click()}>
            browse your computer
          </button>
        </p>
        <small>{limits}. Duplicates are detected and reuse the existing file.</small>
        <input
          ref={input}
          type="file"
          accept={accept}
          multiple={multiple}
          hidden
          onChange={(e) => {
            if (e.target.files?.length) add(e.target.files)
            e.target.value = ''
          }}
        />
      </div>

      {jobs.length > 0 && (
        <ul className="a-upload__jobs" aria-live="polite">
          {jobs.map((job) => (
            <li key={job.id} className={`is-${job.status}`}>
              {job.preview || job.asset?.thumb_url ? (
                <img src={job.asset?.thumb_url || job.preview || ''} alt="" />
              ) : (
                <span className="a-upload__ph">
                  <Icon name="file" />
                </span>
              )}
              <div className="a-upload__meta">
                <strong className="a-trunc">{job.file.name}</strong>
                {job.status === 'error' ? (
                  <small className="is-error">{job.error}</small>
                ) : job.status === 'done' ? (
                  <small>{job.duplicate ? 'Already in the library — using the existing file' : `Uploaded · ${bytes(job.file.size)}`}</small>
                ) : (
                  <span className="a-progress" role="progressbar" aria-valuenow={job.progress} aria-valuemin={0} aria-valuemax={100} aria-label={`Uploading ${job.file.name}`}>
                    <span style={{ width: `${job.status === 'queued' ? 0 : job.progress}%` }} />
                  </span>
                )}
              </div>
              {job.status === 'done' && <Icon name="check" className="a-upload__ok" />}
              {job.status === 'error' && (
                <button type="button" className="a-iconbtn a-iconbtn--sm" aria-label="Dismiss" onClick={() => setJobs((all) => all.filter((j) => j.id !== job.id))}>
                  <Icon name="x" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
