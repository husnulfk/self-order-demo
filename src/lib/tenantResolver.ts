export type TenantMode = 'subdomain' | 'path' | 'default'

export interface TenantResolution {
  slug: string
  mode: TenantMode
}

const SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/

const RESERVED_PATH_SEGMENTS = new Set([
  't',
  'meja',
  'orders',
  'admin',
  'api',
  'uploads',
  'healthz',
  'www',
  'app',
  'static',
  'assets',
])

const RESERVED_SUBDOMAINS = new Set(['www', 'api', 'app'])

function isIPAddress(host: string): boolean {
  return /^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(':')
}

export function extractSubdomainSlug(
  hostname: string,
  baseDomain = 'selforder.id',
): string | null {
  const host = hostname.trim().toLowerCase()
  if (!host || host === 'localhost' || isIPAddress(host)) {
    return null
  }

  if (host.endsWith('.localhost')) {
    const sub = host.slice(0, -'.localhost'.length).split('.')[0]
    if (sub && !RESERVED_SUBDOMAINS.has(sub) && SLUG_RE.test(sub)) {
      return sub
    }
    return null
  }

  const normalizedBase = baseDomain.trim().toLowerCase()
  if (normalizedBase && normalizedBase !== 'localhost') {
    if (
      host === normalizedBase ||
      host === `www.${normalizedBase}` ||
      host === `api.${normalizedBase}` ||
      host === `app.${normalizedBase}`
    ) {
      return null
    }
    const suffix = `.${normalizedBase}`
    if (host.endsWith(suffix)) {
      const sub = host.slice(0, -suffix.length).split('.')[0]
      if (sub && !RESERVED_SUBDOMAINS.has(sub) && SLUG_RE.test(sub)) {
        return sub
      }
    }
    return null
  }

  const parts = host.split('.')
  if (parts.length >= 3) {
    const sub = parts[0]
    if (sub && !RESERVED_SUBDOMAINS.has(sub) && SLUG_RE.test(sub)) {
      return sub
    }
  }
  return null
}

export function extractPathSlug(pathname: string): string | null {
  const seg = pathname.split('/').filter(Boolean)[0]?.toLowerCase() ?? ''
  if (!seg || RESERVED_PATH_SEGMENTS.has(seg)) {
    return null
  }
  if (SLUG_RE.test(seg)) {
    return seg
  }
  return null
}

export function resolveTenantFromLocation(
  pathname: string,
  hostname: string,
  options?: { baseDomain?: string; defaultSlug?: string },
): TenantResolution {
  const baseDomain = options?.baseDomain ?? 'selforder.id'
  const defaultSlug = (options?.defaultSlug ?? 'selforder').trim().toLowerCase() || 'selforder'

  const sub = extractSubdomainSlug(hostname, baseDomain)
  if (sub) {
    return { slug: sub, mode: 'subdomain' }
  }
  const pathSlug = extractPathSlug(pathname)
  if (pathSlug) {
    return { slug: pathSlug, mode: 'path' }
  }
  return {
    slug: defaultSlug,
    mode: 'default',
  }
}

export function formatTenantPath(
  subPath: string,
  resolution: TenantResolution,
): string {
  const normalized = subPath.startsWith('/') ? subPath : `/${subPath}`
  if (resolution.mode === 'path') {
    if (normalized === '/') {
      return `/${resolution.slug}`
    }
    return `/${resolution.slug}${normalized}`
  }
  return normalized
}
