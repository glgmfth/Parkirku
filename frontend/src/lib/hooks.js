import { useCallback, useEffect, useMemo, useState } from 'react'
import api, { apiErrorMessage } from './api'

const EMPTY_LIST = Object.freeze([])

export function useFetch(url, { params, enabled = true, initialData = null } = {}) {
  const [data, setData] = useState(initialData)
  const [loading, setLoading] = useState(Boolean(enabled && url))
  const [error, setError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const paramsKey = JSON.stringify(params || {})

  useEffect(() => {
    if (!enabled || !url) {
      setLoading(false)
      return undefined
    }

    const controller = new AbortController()
    setLoading(true)
    setError('')

    api
      .get(url, { params: params || {}, signal: controller.signal })
      .then(({ data: response }) => setData(response))
      .catch((err) => {
        if (err.code !== 'ERR_CANCELED' && err.name !== 'CanceledError') {
          setError(apiErrorMessage(err))
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
    // paramsKey intentionally represents the params object.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, paramsKey, enabled, refreshKey])

  const reload = useCallback(() => setRefreshKey((value) => value + 1), [])

  return { data, loading, error, reload, setData }
}

export function useList(url, initialParams = {}) {
  const [params, setParams] = useState(initialParams)
  const [page, setPage] = useState(1)
  const query = useMemo(() => ({ ...params, page }), [params, page])
  const { data, loading, error, reload } = useFetch(url, { params: query })

  const setParam = useCallback((key, value) => {
    setPage(1)
    setParams((current) => {
      const next = { ...current, [key]: value }
      if (value === '' || value === null || value === undefined) delete next[key]
      return next
    })
  }, [])

  const resetParams = useCallback((next = {}) => {
    setPage(1)
    setParams(next)
  }, [])

  return {
    items: data?.data ?? EMPTY_LIST,
    meta: data?.meta || null,
    links: data?.links || null,
    params,
    page,
    setPage,
    setParam,
    resetParams,
    loading,
    error,
    reload,
  }
}

export function useAsyncAction() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const run = useCallback(async (action, { fallback = 'Tindakan gagal diproses.' } = {}) => {
    setBusy(true)
    setError('')
    try {
      return await action()
    } catch (err) {
      setError(apiErrorMessage(err, fallback))
      throw err
    } finally {
      setBusy(false)
    }
  }, [])

  return { busy, error, setError, run }
}

export function useDebouncedValue(value, delay = 350) {
  const [debounced, setDebounced] = useState(value)

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay)
    return () => window.clearTimeout(timer)
  }, [value, delay])

  return debounced
}

export function useDocumentTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} | ParkirKu` : 'ParkirKu | Smart Parking'
  }, [title])
}
