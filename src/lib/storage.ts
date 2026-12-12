import { getActiveTenantSlug } from './tenant'
import type { AuthUser } from './types'

const CART_STORAGE_KEY = 'selforder_cart_v1'
const ACTIVE_ORDER_KEY = 'selforder_active_order_code'
const AUTH_TOKEN_KEY = 'selforder_admin_jwt'
const AUTH_USER_KEY = 'selforder_admin_user'
const CUSTOMER_SESSION_KEY = 'selforder_customer_session_v1'

export interface CustomerSessionRecord {
  token: string
  expiresAt: string
  tableToken: string
  tableNumber: string
}

export function authTokenStorageKey(tenantSlug = getActiveTenantSlug()): string {
  return `${AUTH_TOKEN_KEY}__${tenantSlug}`
}

export function authUserStorageKey(tenantSlug = getActiveTenantSlug()): string {
  return `${AUTH_USER_KEY}__${tenantSlug}`
}

export function getStoredJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key)
    if (!raw) return fallback
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

export function setStoredJson<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

function activeOrderStorageKey(tableToken: string, tenantSlug = getActiveTenantSlug()): string {
  return `${ACTIVE_ORDER_KEY}_${tenantSlug}_${tableToken}`
}

export function getActiveOrderCode(tableToken: string): string | null {
  if (!tableToken) return null
  try {
    window.localStorage.removeItem(ACTIVE_ORDER_KEY)
    return window.localStorage.getItem(activeOrderStorageKey(tableToken))
  } catch {
    return null
  }
}

export function setActiveOrderCode(tableToken: string, code: string | null): void {
  if (!tableToken) return
  try {
    window.localStorage.removeItem(ACTIVE_ORDER_KEY)
    const key = activeOrderStorageKey(tableToken)
    if (code) {
      window.localStorage.setItem(key, code)
    } else {
      window.localStorage.removeItem(key)
    }
  } catch {
    // Ignore storage errors
  }
}

export function getAuthToken(tenantSlug = getActiveTenantSlug()): string | null {
  try {
    return window.localStorage.getItem(authTokenStorageKey(tenantSlug))
  } catch {
    return null
  }
}

export function setAuthToken(token: string | null, tenantSlug = getActiveTenantSlug()): void {
  try {
    const key = authTokenStorageKey(tenantSlug)
    if (token) {
      window.localStorage.setItem(key, token)
    } else {
      window.localStorage.removeItem(key)
    }
  } catch {
    // Ignore storage errors
  }
}

export function getAuthUser(tenantSlug = getActiveTenantSlug()): AuthUser | null {
  try {
    const raw = window.localStorage.getItem(authUserStorageKey(tenantSlug))
    if (!raw) return null
    return JSON.parse(raw) as AuthUser
  } catch {
    return null
  }
}

export function setAuthUser(user: AuthUser | null, tenantSlug = getActiveTenantSlug()): void {
  try {
    const key = authUserStorageKey(tenantSlug)
    if (user) {
      window.localStorage.setItem(key, JSON.stringify(user))
    } else {
      window.localStorage.removeItem(key)
    }
  } catch {
    // Ignore storage errors
  }
}

export function cartStorageKey(tableToken: string, tenantSlug = getActiveTenantSlug()): string {
  return `${CART_STORAGE_KEY}_${tenantSlug}_${tableToken}`
}

export function clearLegacyGlobalCart(): void {
  try {
    window.localStorage.removeItem(CART_STORAGE_KEY)
  } catch {
    // Ignore storage errors
  }
}

function customerSessionStorageKey(tableKey: string, tenantSlug = getActiveTenantSlug()): string {
  return `${CUSTOMER_SESSION_KEY}_${tenantSlug}_${tableKey}`
}

export function getCustomerSession(
  tableKey: string,
  tenantSlug = getActiveTenantSlug(),
): CustomerSessionRecord | null {
  if (!tableKey) return null
  try {
    const raw = window.localStorage.getItem(customerSessionStorageKey(tableKey, tenantSlug))
    if (!raw) return null
    const parsed = JSON.parse(raw) as CustomerSessionRecord
    if (!parsed?.token) return null
    if (parsed.expiresAt && new Date(parsed.expiresAt).getTime() <= Date.now()) {
      window.localStorage.removeItem(customerSessionStorageKey(tableKey, tenantSlug))
      return null
    }
    return parsed
  } catch {
    return null
  }
}

export function setCustomerSession(
  tableKey: string,
  tokenOrRecord: string | CustomerSessionRecord,
  expiresAt?: string,
  tenantSlug = getActiveTenantSlug(),
): void {
  if (!tableKey) return
  const record: CustomerSessionRecord =
    typeof tokenOrRecord === 'string'
      ? {
          token: tokenOrRecord,
          expiresAt: expiresAt ?? '',
          tableToken: tableKey,
          tableNumber: '',
        }
      : tokenOrRecord
  if (!record?.token) return
  try {
    window.localStorage.setItem(
      customerSessionStorageKey(tableKey, tenantSlug),
      JSON.stringify(record),
    )
  } catch {
    // Ignore storage errors
  }
}

export function clearCustomerSession(
  tableKey: string,
  tenantSlug = getActiveTenantSlug(),
): void {
  if (!tableKey) return
  try {
    window.localStorage.removeItem(customerSessionStorageKey(tableKey, tenantSlug))
  } catch {
    // Ignore storage errors
  }
}

export { AUTH_TOKEN_KEY, AUTH_USER_KEY, CART_STORAGE_KEY }
