import { useCallback, useEffect, useSyncExternalStore } from 'react'

/**
 * A small in-memory cache for lists and pages, so moving between screens is
 * instant and doesn't re-download data that was just fetched.
 *
 * - A screen shows what's cached straight away, then quietly refreshes if the
 *   data is older than MAX_AGE_MS.
 * - After anything changes (lend, return, add, edit…), call invalidateAll():
 *   screens on view refresh in place; everything else is dropped and loads
 *   fresh the next time it's opened.
 * - Nothing is kept between visits or after signing out.
 */

const MAX_AGE_MS = 60_000

interface Entry {
  data?: unknown
  error?: string
  fetchedAt: number
  fetcher?: () => Promise<unknown>
  inFlight?: Promise<void>
}

const entries = new Map<string, Entry>()
const listeners = new Map<string, Set<() => void>>()
const EMPTY: Entry = { fetchedAt: 0 }

function set(key: string, patch: Partial<Entry>) {
  // A new object each time, so React sees the change.
  entries.set(key, { ...(entries.get(key) ?? EMPTY), ...patch })
  listeners.get(key)?.forEach((notify) => notify())
}

function revalidate(key: string): Promise<void> {
  const entry = entries.get(key)
  if (!entry?.fetcher) return Promise.resolve()
  if (entry.inFlight) return entry.inFlight
  const inFlight = entry
    .fetcher()
    .then((data) => set(key, { data, error: undefined, fetchedAt: Date.now(), inFlight: undefined }))
    .catch((err: unknown) =>
      set(key, {
        error: err instanceof Error ? err.message : 'Something went wrong loading this. Please try again.',
        inFlight: undefined,
      })
    )
  set(key, { inFlight })
  return inFlight
}

/** Mark everything out of date after a change. */
export function invalidateAll() {
  for (const key of [...entries.keys()]) {
    if (listeners.get(key)?.size) {
      void revalidate(key)
    } else {
      entries.delete(key)
    }
  }
}

/** Forget everything, e.g. when signing out. */
export function clearCache() {
  entries.clear()
}

/**
 * Read `key` from the cache, fetching it with `fetcher` if it's missing or
 * old. `fetcher` should throw an Error with a friendly message on failure.
 */
export function useCached<T>(key: string, fetcher: () => Promise<T>) {
  const subscribe = useCallback(
    (notify: () => void) => {
      let set_ = listeners.get(key)
      if (!set_) listeners.set(key, (set_ = new Set()))
      set_.add(notify)
      return () => {
        set_.delete(notify)
      }
    },
    [key]
  )
  const entry = useSyncExternalStore(subscribe, () => entries.get(key) ?? EMPTY)

  useEffect(() => {
    const current = entries.get(key)
    // Keep the latest fetcher so refreshes use the current screen's query.
    entries.set(key, { ...(current ?? EMPTY), fetcher })
    if (!current || current.data === undefined || Date.now() - current.fetchedAt > MAX_AGE_MS) {
      void revalidate(key)
    }
    // The fetcher is recreated on every render; the key identifies the query.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  const refresh = useCallback(() => revalidate(key), [key])

  return {
    data: entry.data as T | undefined,
    error: entry.data === undefined ? (entry.error ?? null) : null,
    refresh,
  }
}
