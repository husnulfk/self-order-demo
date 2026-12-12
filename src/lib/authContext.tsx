import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { AUTH_UNAUTHORIZED_EVENT, ApiError, getMe } from './api'
import { queryClient } from './queryClient'
import {
  authTokenStorageKey,
  authUserStorageKey,
  getAuthToken,
  getAuthUser,
  setAuthToken,
  setAuthUser,
} from './storage'
import { getActiveTenantSlug, subscribeTenantChange } from './tenant'
import type { AuthUser } from './types'

interface AuthContextValue {
  token: string | null
  user: AuthUser | null
  tenantSlug: string
  isAuthenticated: boolean
  login: (jwt: string, user?: AuthUser) => void
  logout: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

function parseJwtUser(jwt: string | null): AuthUser | null {
  if (!jwt) return null
  try {
    const parts = jwt.split('.')
    if (parts.length < 2) return null
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/')
    const json = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => `%${`00${c.charCodeAt(0).toString(16)}`.slice(-2)}`)
        .join(''),
    )
    const payload = JSON.parse(json) as {
      uid?: number
      username?: string
      role?: string
      tenant_id?: number
      tenant_slug?: string
    }
    if (!payload.username) return null
    return {
      id: payload.uid,
      username: payload.username,
      role: payload.role,
      tenant_id: payload.tenant_id,
      tenant_slug: payload.tenant_slug,
    }
  } catch {
    return null
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [tenantSlug, setTenantSlug] = useState<string>(() => getActiveTenantSlug())
  const [token, setTokenState] = useState<string | null>(() => getAuthToken(getActiveTenantSlug()))
  const [user, setUserState] = useState<AuthUser | null>(() => {
    const slug = getActiveTenantSlug()
    const stored = getAuthUser(slug)
    if (stored) return stored
    return parseJwtUser(getAuthToken(slug))
  })

  useEffect(() => {
    return subscribeTenantChange((next) => {
      setTenantSlug(next.slug)
      const nextToken = getAuthToken(next.slug)
      setTokenState(nextToken)
      setUserState(getAuthUser(next.slug) ?? parseJwtUser(nextToken))
      queryClient.clear()
    })
  }, [])

  const login = useCallback(
    (jwt: string, nextUser?: AuthUser) => {
      const slug = getActiveTenantSlug()
      setAuthToken(jwt, slug)
      setTokenState(jwt)
      const resolved = nextUser ?? parseJwtUser(jwt)
      setAuthUser(resolved, slug)
      setUserState(resolved)
    },
    [],
  )

  const logout = useCallback(() => {
    const slug = getActiveTenantSlug()
    setAuthToken(null, slug)
    setAuthUser(null, slug)
    setTokenState(null)
    setUserState(null)
    queryClient.clear()
  }, [])

  useEffect(() => {
    const handleUnauthorized = () => {
      logout()
    }
    const handleStorage = (event: StorageEvent) => {
      const activeTokKey = authTokenStorageKey(tenantSlug)
      const activeUsrKey = authUserStorageKey(tenantSlug)
      if (event.key !== activeTokKey && event.key !== activeUsrKey) {
        return
      }
      const nextToken = getAuthToken(tenantSlug)
      setTokenState(nextToken)
      if (!nextToken) {
        setUserState(null)
        queryClient.clear()
      } else {
        setUserState(getAuthUser(tenantSlug) ?? parseJwtUser(nextToken))
      }
    }
    window.addEventListener(AUTH_UNAUTHORIZED_EVENT, handleUnauthorized)
    window.addEventListener('storage', handleStorage)
    return () => {
      window.removeEventListener(AUTH_UNAUTHORIZED_EVENT, handleUnauthorized)
      window.removeEventListener('storage', handleStorage)
    }
  }, [logout, tenantSlug])

  useEffect(() => {
    if (!token) return
    let cancelled = false
    getMe()
      .then((me) => {
        if (cancelled) return
        if (me.tenant_slug && me.tenant_slug !== tenantSlug) {
          logout()
          return
        }
        setAuthUser(me, tenantSlug)
        setUserState(me)
      })
      .catch((err) => {
        if (cancelled) return
        if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
          logout()
        }
      })
    return () => {
      cancelled = true
    }
  }, [token, tenantSlug, logout])

  const value = useMemo<AuthContextValue>(
    () => ({
      token,
      user,
      tenantSlug,
      isAuthenticated: Boolean(token),
      login,
      logout,
    }),
    [token, user, tenantSlug, login, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth harus digunakan di dalam AuthProvider')
  }
  return ctx
}
