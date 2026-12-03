import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { now, useApp } from './store'

/** Re-renders every `ms` with the demo-clock time. */
export function useNow(ms = 1000) {
  const offset = useApp((s) => s.clockOffset)
  const [t, setT] = useState(() => now())
  useEffect(() => {
    setT(now())
    const id = setInterval(() => setT(now()), ms)
    return () => clearInterval(id)
  }, [ms, offset])
  return t
}

/**
 * Runs the simulated kitchen in exactly one tab/iframe (Web Locks leader election),
 * so split-screen demos don't double-advance orders.
 */
export function useKitchenTicker(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return
    let stop = false
    let id: ReturnType<typeof setInterval> | undefined
    const run = () => {
      useApp.getState().tick()
      id = setInterval(() => !stop && useApp.getState().tick(), 1000)
    }
    if ('locks' in navigator) {
      const ctrl = new AbortController()
      let release: (() => void) | undefined
      navigator.locks
        .request('preserve-kitchen-ticker', { signal: ctrl.signal }, () => {
          if (stop) return
          run()
          return new Promise<void>((resolve) => { release = resolve })
        })
        .catch(() => {})
      return () => {
        stop = true
        ctrl.abort()
        release?.()
        clearInterval(id)
      }
    }
    run()
    return () => {
      stop = true
      clearInterval(id)
    }
  }, [enabled])
}

export function useOnline() {
  return useSyncExternalStore(
    (cb) => {
      window.addEventListener('online', cb)
      window.addEventListener('offline', cb)
      return () => {
        window.removeEventListener('online', cb)
        window.removeEventListener('offline', cb)
      }
    },
    () => navigator.onLine,
  )
}

/** Fires `fn(prev, next)` when the selected value changes (not on first render). */
export function useChange<T>(value: T, fn: (prev: T, next: T) => void) {
  const prev = useRef(value)
  useEffect(() => {
    if (prev.current !== value) fn(prev.current, value)
    prev.current = value
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])
}

export const inIframe = typeof window !== 'undefined' && window.self !== window.top
