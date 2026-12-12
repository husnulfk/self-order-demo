import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { queryClient } from './queryClient'
import {
  extractPathSlug,
  extractSubdomainSlug,
  formatTenantPath,
  resolveTenantFromLocation as resolveTenantCore,
  type TenantMode,
  type TenantResolution,
} from './tenantResolver'

export { extractPathSlug, extractSubdomainSlug, formatTenantPath }
export type { TenantMode, TenantResolution }

const DEFAULT_TENANT_SLUG = 'kopiteduh'
const BASE_DOMAIN = 'kopiteduh.demo'

export function resolveTenantFromLocation(
  pathname: string,
  hostname: string,
): TenantResolution {
  return resolveTenantCore(pathname, hostname, {
    baseDomain: BASE_DOMAIN,
    defaultSlug: DEFAULT_TENANT_SLUG,
  })
}

let activeResolution: TenantResolution = {
  slug: DEFAULT_TENANT_SLUG,
  mode: 'default',
}

const listeners = new Set<(res: TenantResolution) => void>()

export function getActiveTenantSlug(): string {
  return activeResolution.slug
}

export function isQonitaTenant(_slug: string = activeResolution.slug): boolean {
  return false
}

export function getActiveTenantMode(): TenantMode {
  return activeResolution.mode
}

export function setActiveTenant(next: TenantResolution): void {
  if (
    activeResolution.slug === next.slug &&
    activeResolution.mode === next.mode
  ) {
    return
  }
  activeResolution = next
  listeners.forEach((cb) => cb(next))
}

export function subscribeTenantChange(
  cb: (res: TenantResolution) => void,
): () => void {
  listeners.add(cb)
  return () => {
    listeners.delete(cb)
  }
}

export function buildTenantPath(subPath: string): string {
  return formatTenantPath(subPath, activeResolution)
}

export const tenantPath = buildTenantPath

export function TenantSync() {
  const location = useLocation()
  const detected = resolveTenantFromLocation(
    location.pathname,
    typeof window !== 'undefined' ? window.location.hostname : '',
  )
  const prevSlugRef = useRef(activeResolution.slug)

  if (
    activeResolution.slug !== detected.slug ||
    activeResolution.mode !== detected.mode
  ) {
    setActiveTenant(detected)
  }

  useEffect(() => {
    if (prevSlugRef.current !== detected.slug) {
      prevSlugRef.current = detected.slug
      queryClient.clear()
    }
  }, [detected.slug])

  return null
}
