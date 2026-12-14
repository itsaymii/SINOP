import { useCallback, useEffect, useState } from 'react'

// Loads one page of an admin list, and loads it again when the filters or page change.
// `fetcher` gets the query and returns the API's paginated answer.
export function useAdminList(fetcher, query, pageSize = 20) {
  const [page, setPage] = useState(1)
  const [data, setData] = useState({ count: 0, results: [] })
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [loadedKey, setLoadedKey] = useState(null)
  const queryKey = JSON.stringify(query)

  // A new filter starts again from the first page.
  const [lastQueryKey, setLastQueryKey] = useState(queryKey)
  if (queryKey !== lastQueryKey) {
    setLastQueryKey(queryKey)
    setPage(1)
  }

  // The list is loading until the answer for the current filters, page and reload has come back.
  const requestKey = `${queryKey}|${page}|${pageSize}|${reloadKey}`
  const loading = loadedKey !== requestKey

  useEffect(() => {
    let cancelled = false
    const timer = window.setTimeout(() => {
      fetcher({ ...JSON.parse(queryKey), page, page_size: pageSize })
        .then((payload) => {
          if (!cancelled) {
            setData(payload)
            setError('')
          }
        })
        .catch((loadError) => {
          if (!cancelled) {
            setError(loadError.message)
          }
        })
        .finally(() => {
          if (!cancelled) {
            setLoadedKey(requestKey)
          }
        })
    }, 250)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [fetcher, queryKey, page, pageSize, requestKey])

  const reload = useCallback(() => setReloadKey((value) => value + 1), [])

  return { ...data, rows: data.results || [], page, setPage, pageSize, loading, error, reload, setData }
}
