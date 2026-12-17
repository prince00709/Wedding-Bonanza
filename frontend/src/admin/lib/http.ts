import { api, apiError } from '../../lib/api'

export { api, apiError }

export interface ListMeta {
  total: number
  page: number
  per_page: number
  last_page: number
  from: number | null
  to: number | null
  counts?: Record<string, number>
  [key: string]: unknown
}

export interface ListResponse<T, M = ListMeta> {
  data: T[]
  meta: M
}

export type Params = Record<string, string | number | undefined | null>

function clean(params: Params) {
  return Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ''))
}

export async function getList<T, M = ListMeta>(url: string, params: Params, signal?: AbortSignal) {
  const { data } = await api.get<ListResponse<T, M>>(url, { params: clean(params), signal })
  return data
}

export async function getData<T>(url: string, params: Params = {}, signal?: AbortSignal) {
  const { data } = await api.get<{ data: T }>(url, { params: clean(params), signal })
  return data.data
}

export async function send<T = unknown>(method: 'post' | 'put' | 'delete', url: string, body?: unknown) {
  const { data } = await api.request<{ data: T; message?: string }>({ method, url, data: body })
  return data
}

/** Downloads a server-generated file (export, invoice) through the authenticated client. */
export async function download(url: string, params: Params = {}) {
  try {
    const response = await api.get<Blob>(url, { params: clean(params), responseType: 'blob' })
    const disposition = String(response.headers['content-disposition'] || '')
    const name = /filename="?([^";]+)"?/i.exec(disposition)?.[1] || 'download'
    const href = URL.createObjectURL(response.data)
    const a = document.createElement('a')
    a.href = href
    a.download = name
    document.body.appendChild(a)
    a.click()
    a.remove()
    window.setTimeout(() => URL.revokeObjectURL(href), 4000)
    return name
  } catch (error) {
    // Blob error bodies hide the JSON message; read it back out.
    const blob = (error as { response?: { data?: unknown } })?.response?.data
    if (blob instanceof Blob) {
      try {
        const json = JSON.parse(await blob.text())
        throw new Error(json?.message || 'The download failed.')
      } catch (inner) {
        if (inner instanceof Error && inner.message) throw inner
      }
    }
    throw new Error(apiError(error, 'The download failed.'))
  }
}
