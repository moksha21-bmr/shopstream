import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useAuth } from '../hooks/useAuth'
import { getStoredToken } from '../lib/api'
import { LiveContext } from './liveContext'

function socketUrl() {
  // In production the address comes from VITE_WS_URL (set at build time).
  // On a laptop, the Vite dev server forwards /api/ws to the backend.
  if (import.meta.env.VITE_WS_URL) return import.meta.env.VITE_WS_URL
  const scheme = window.location.protocol === 'https:' ? 'wss' : 'ws'
  return `${scheme}://${window.location.host}/api/ws`
}

export default function LiveProvider({ children }) {
  const { user } = useAuth()
  const userId = user?.id ?? null
  const [connected, setConnected] = useState(false)
  const listeners = useRef(new Set())

  const subscribe = useCallback((listener) => {
    listeners.current.add(listener)
    return () => listeners.current.delete(listener)
  }, [])

  useEffect(() => {
    if (userId === null) return
    const token = getStoredToken()
    if (!token) return

    let ws
    let retryTimer
    let heartbeat
    let attempts = 0
    let everConnected = false
    let stopped = false

    function emit(message) {
      listeners.current.forEach((listener) => listener(message))
    }

    function connect() {
      ws = new WebSocket(socketUrl())
      ws.onopen = () => ws.send(JSON.stringify({ type: 'auth', token }))
      ws.onmessage = (e) => {
        if (e.data === 'pong') return
        let message
        try {
          message = JSON.parse(e.data)
        } catch {
          return
        }
        if (message.type === 'ready') {
          attempts = 0
          setConnected(true)
          heartbeat = setInterval(() => {
            if (ws.readyState === WebSocket.OPEN) ws.send('ping')
          }, 25000)
          // After a dropped connection, pages should reload what they show
          if (everConnected) emit({ type: 'live.reconnected' })
          everConnected = true
          return
        }
        emit(message)
      }
      ws.onclose = (e) => {
        clearInterval(heartbeat)
        setConnected(false)
        // 1008 means the server rejected our token, so retrying is pointless
        if (stopped || e.code === 1008) return
        const delay = Math.min(1000 * 2 ** attempts, 30000)
        attempts += 1
        retryTimer = setTimeout(connect, delay)
      }
    }

    connect()
    return () => {
      stopped = true
      clearTimeout(retryTimer)
      clearInterval(heartbeat)
      ws?.close()
    }
  }, [userId])

  const value = useMemo(() => ({ connected, subscribe }), [connected, subscribe])

  return <LiveContext.Provider value={value}>{children}</LiveContext.Provider>
}