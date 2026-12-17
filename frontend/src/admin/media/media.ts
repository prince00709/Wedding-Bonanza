import { api } from '../lib/http'

export type MediaKind = 'image' | 'video' | 'audio' | 'document'

export interface MediaAsset {
  id: number
  name: string
  original_name: string | null
  path: string
  url: string
  thumb_url: string | null
  kind: MediaKind
  mime: string | null
  format: string
  size: number
  width: number | null
  height: number | null
  alt: string | null
  folder: string | null
  tags: string[] | null
  source: 'upload' | 'site'
  read_only: boolean
  cdn_url: string | null
  uploaded_by: { id: number; name: string } | null
  created_at: string | null
  duplicate?: boolean
}

export interface MediaUsage {
  type: string
  id: number
  label: string
  field: string
  link: string | null
}

export interface MediaStats {
  total: number
  bytes: number
  uploaded_bytes: number
  site_bytes: number
  by_kind: { kind: MediaKind; count: number; bytes: number }[]
  this_month: number
  folders: string[]
}

export const KIND_LABEL: Record<MediaKind, string> = { image: 'Images', video: 'Video', audio: 'Audio', document: 'Documents' }

export const ACCEPT: Record<MediaKind, string[]> = {
  image: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'],
  video: ['video/mp4', 'video/webm'],
  audio: ['audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/x-wav', 'audio/ogg'],
  document: ['application/pdf'],
}

export const MAX_MB: Record<MediaKind, number> = { image: 10, audio: 20, video: 40, document: 10 }

export const UPLOAD_FOLDERS = ['uploads', 'marketing', 'login', 'themes', 'designs', 'invitations', 'support', 'brand']

export function kindOf(mime: string): MediaKind | null {
  for (const [kind, list] of Object.entries(ACCEPT) as [MediaKind, string[]][]) {
    if (list.includes(mime)) return kind
  }
  return null
}

/** Client-side pre-check; the server re-validates the real file signature. */
export function validateFile(file: File, kinds: MediaKind[]): string | null {
  const kind = kindOf(file.type)
  if (!kind || !kinds.includes(kind)) {
    const allowed = kinds.map((k) => KIND_LABEL[k].toLowerCase()).join(', ')
    return `${file.name} isn’t a supported file. Allowed: ${allowed} (JPG, PNG, WebP, GIF${kinds.includes('audio') ? ', MP3, WAV, OGG' : ''}${kinds.includes('video') ? ', MP4, WebM' : ''}${kinds.includes('document') ? ', PDF' : ''}).`
  }
  if (file.size > MAX_MB[kind] * 1024 * 1024) return `${file.name} is larger than ${MAX_MB[kind]} MB.`
  return null
}

export async function uploadAsset(file: File, opts: { folder?: string; onProgress?: (pct: number) => void; signal?: AbortSignal } = {}) {
  const form = new FormData()
  form.append('file', file)
  if (opts.folder) form.append('folder', opts.folder)
  const { data } = await api.post<{ data: MediaAsset; message: string }>('/admin/media', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
    signal: opts.signal,
    onUploadProgress: (e) => {
      if (e.total) opts.onProgress?.(Math.round((e.loaded / e.total) * 100))
    },
  })
  return data
}

/** Single-file upload for the invitation studio; in the customer studio this resolves to /account/upload. */
export async function studioUpload(file: File, opts: { folder?: string; onProgress?: (pct: number) => void } = {}) {
  const form = new FormData()
  form.append('file', file)
  if (opts.folder) form.append('folder', opts.folder)
  const { data } = await api.post<{ data: { url: string; asset: MediaAsset } }>('/admin/upload', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress: (e) => {
      if (e.total) opts.onProgress?.(Math.round((e.loaded / e.total) * 100))
    },
  })
  return data.data
}

/** Display URL for an asset (CDN copy when configured). */
export function assetUrl(asset: Pick<MediaAsset, 'url' | 'cdn_url'>) {
  return asset.cdn_url || asset.url
}

/** Absolute URL for copying: relative site paths get the current origin. */
export function absoluteUrl(url: string) {
  if (/^https?:\/\//i.test(url)) return url
  return `${window.location.origin}${url.startsWith('/') ? '' : '/'}${url}`
}
