import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  getMe,
  getStoredToken,
  loginUser,
  registerUser,
  storeToken,
} from '../lib/api'
import { AuthContext } from './authContext'

export default function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  // Start in "loading" only if a saved token needs checking
  const [loading, setLoading] = useState(() => Boolean(getStoredToken()))

  // On first load, check that a saved token is still valid
  useEffect(() => {
    if (!getStoredToken()) return
    let cancelled = false
    getMe()
      .then((data) => {
        if (!cancelled) setUser(data)
      })
      .catch((err) => {
        if (err.status === 401) storeToken(null)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const login = useCallback(async (email, password) => {
    const data = await loginUser({ email, password })
    storeToken(data.access_token)
    setUser(data.user)
    return data.user
  }, [])

  const register = useCallback(
    async (fullName, email, password) => {
      await registerUser({ full_name: fullName, email, password })
      return login(email, password)
    },
    [login],
  )

  const logout = useCallback(() => {
    storeToken(null)
    setUser(null)
  }, [])

  const value = useMemo(
    () => ({ user, loading, login, register, logout }),
    [user, loading, login, register, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}