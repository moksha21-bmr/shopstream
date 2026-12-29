import { useContext, useEffect, useRef } from 'react'
import { LiveContext } from '../context/liveContext'

// Run `handler` for every live message the server sends.
// The handler may change on every render; the latest one is always used.
export function useLiveEvents(handler) {
  const live = useContext(LiveContext)
  const subscribe = live?.subscribe
  const latest = useRef(handler)

  useEffect(() => {
    latest.current = handler
  }, [handler])

  useEffect(() => {
    if (!subscribe) return
    return subscribe((event) => latest.current(event))
  }, [subscribe])
}

export function useLiveConnected() {
  const live = useContext(LiveContext)
  return live ? live.connected : false
}