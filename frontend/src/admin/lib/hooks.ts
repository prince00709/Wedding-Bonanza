import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { apiError } from './http'

/**
 * List state lives in the URL so filters survive reloads, back/forward and shared links.
 * Changing any filter resets the page to 1.
 */
export function useListState<K extends string>(defaults: Partial<Record<K | 'q' | 'sort' | 'dir' | 'page' | 'per_page', string>> = {}, uiKeys: string[] = []) {
  const [params, setParams] = useSearchParams()
  const defaultsRef = useRef(defaults as Record<string, string | undefined>)
  const base = defaultsRef.current

  const get = useCallback((key: string) => params.get(key) ?? base[key] ?? '', [params, base])

  const set = useCallback(
    (patch: Record<string, string | number | null | undefined>, opts: { keepPage?: boolean } = {}) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          for (const [key, value] of Object.entries(patch)) {
            const v = value === null || value === undefined ? '' : String(value)
            if (v === '' || v === base[key]) next.delete(key)
            else next.set(key, v)
          }
          if (!opts.keepPage && !('page' in patch)) next.delete('page')
          return next
        },
        { replace: true },
      )
    },
    [setParams, base],
  )

  const all = useMemo(() => {
    const out: Record<string, string> = { ...(base as Record<string, string>) }
    params.forEach((v, k) => {
      out[k] = v
    })
    return out
  }, [params, base])

  const toggleSort = useCallback(
    (key: string) => {
      const current = get('sort')
      const dir = get('dir') || 'desc'
      set({ sort: key, dir: current === key ? (dir === 'asc' ? 'desc' : 'asc') : key === 'name' || key === 'title' || key === 'code' ? 'asc' : 'desc' })
    },
    [get, set],
  )

  const clear = useCallback(
    (keys: string[]) => set(Object.fromEntries(keys.map((k) => [k, null]))),
    [set],
  )

  const uiRef = useRef(uiKeys)
  const query = useMemo(() => Object.fromEntries(Object.entries(all).filter(([k]) => !uiRef.current.includes(k))), [all])
  const key = useMemo(() => JSON.stringify(query), [query])

  return { get, set, all, query, key, params, toggleSort, clear }
}

export interface Resource<T> {
  data: T | undefined
  error: string | null
  loading: boolean
  /** True only on the first load; later reloads keep showing stale data. */
  initial: boolean
  reload: () => void
  setData: (updater: T | ((prev: T | undefined) => T | undefined)) => void
}

/** Fetch with abort-on-change and stale-while-revalidate. */
export function useResource<T>(fetcher: (signal: AbortSignal) => Promise<T>, deps: unknown[]): Resource<T> {
  const [data, setData] = useState<T>()
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [tick, setTick] = useState(0)
  const loaded = useRef(false)
  const fetcherRef = useRef(fetcher)
  fetcherRef.current = fetcher

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    fetcherRef
      .current(controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return
        setData(result)
        setError(null)
        loaded.current = true
      })
      .catch((err) => {
        if (controller.signal.aborted || (err as { code?: string })?.code === 'ERR_CANCELED') return
        setError(apiError(err, 'This could not be loaded.'))
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick])

  const reload = useCallback(() => setTick((t) => t + 1), [])

  return { data, error, loading, initial: loading && !loaded.current, reload, setData: setData as Resource<T>['setData'] }
}

export function useDebounced<T>(value: T, ms = 300) {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const id = window.setTimeout(() => setDebounced(value), ms)
    return () => window.clearTimeout(id)
  }, [value, ms])
  return debounced
}

/** Row selection that resets when the visible rows change identity set. */
export function useSelection<Id extends string | number>(visibleIds: Id[]) {
  const [selected, setSelected] = useState<Set<Id>>(new Set())
  const key = visibleIds.join(',')
  useEffect(() => {
    setSelected((prev) => {
      const next = new Set([...prev].filter((id) => visibleIds.includes(id)))
      return next.size === prev.size ? prev : next
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  const toggle = useCallback((id: Id) => {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }, [])

  const allSelected = visibleIds.length > 0 && visibleIds.every((id) => selected.has(id))
  const toggleAll = useCallback(() => {
    setSelected(allSelected ? new Set() : new Set(visibleIds))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allSelected, key])

  return { selected, ids: [...selected], count: selected.size, toggle, toggleAll, allSelected, clear: () => setSelected(new Set()) }
}

/** Ask before closing or reloading the tab while there are unsaved edits. */
export function useUnsavedWarning(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [dirty])
}

export function usePersistentState<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(key)
      return raw ? (JSON.parse(raw) as T) : initial
    } catch {
      return initial
    }
  })
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value))
    } catch {
      /* storage may be unavailable */
    }
  }, [key, value])
  return [value, setValue] as const
}
