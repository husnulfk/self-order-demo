import {
  demoCreateCategory,
  demoCreateMenuItem,
  demoCreateOrder,
  demoCreateTable,
  demoCreateUser,
  demoDeleteCategory,
  demoDeleteMenuItem,
  demoDeleteTable,
  demoDeleteUser,
  demoGetDailyRecap,
  demoGetSalesHistory,
  demoMarkOrderPrinted,
  demoUpdateMenuItem,
  demoUpdateOrderStatus,
  loadDemoDb,
  resetDemoDb,
} from './demoStore'
import { getAuthToken } from './storage'
import type {
  AdminUser,
  AuthLoginRequest,
  AuthLoginResponse,
  AuthUser,
  CreateOrderRequest,
  CreateOrderResponse,
  CreateUserPayload,
  DailyRecapResponse,
  MarkOrderPrintedResponse,
  MenuCategory,
  MenuItem,
  MenuItemPayload,
  Order,
  OrderStatus,
  PublicMenuResponse,
  SalesHistoryParams,
  SalesHistoryResponse,
  StoreInfo,
  TableInfo,
} from './types'

export const AUTH_UNAUTHORIZED_EVENT = 'selforder:unauthorized'

export function resolveAssetUrl(url?: string): string {
  if (!url) return ''
  const trimmed = url.trim()
  if (!trimmed) return ''
  if (
    trimmed.startsWith('/') ||
    trimmed.startsWith('data:image/') ||
    trimmed.startsWith('blob:')
  ) {
    return trimmed
  }
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString()
    }
  } catch {
    // Ignore invalid URL
  }
  return ''
}

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

const delay = (ms = 120) => new Promise((resolve) => window.setTimeout(resolve, ms))

/* ==================== DEMO CONTROLS ==================== */

export function resetAllDemoData(): void {
  resetDemoDb()
}

export async function simulateDemoPayment(code: string): Promise<Order> {
  await delay(280)
  return demoUpdateOrderStatus(code, 'paid')
}

export async function advanceDemoOrderStatus(code: string): Promise<Order> {
  await delay(180)
  const db = loadDemoDb()
  const order = db.orders.find((o) => o.code.toLowerCase() === code.toLowerCase())
  if (!order) throw new ApiError(404, 'Pesanan tidak ditemukan.')
  const flow: OrderStatus[] = ['pending_payment', 'paid', 'preparing', 'ready', 'completed']
  const idx = flow.indexOf(order.status)
  const next = idx >= 0 && idx < flow.length - 1 ? flow[idx + 1] : order.status
  return demoUpdateOrderStatus(order.id, next)
}

/* ==================== PUBLIC API (Pelanggan) ==================== */

export async function getPublicStore(): Promise<StoreInfo> {
  return loadDemoDb().store
}

export async function getPublicTables(): Promise<TableInfo[]> {
  return loadDemoDb().tables.filter((t) => t.is_active)
}

export async function getTableByToken(tokenOrSlug: string): Promise<TableInfo> {
  const db = loadDemoDb()
  const found = db.tables.find(
    (t) =>
      t.token === tokenOrSlug ||
      t.slug === tokenOrSlug ||
      t.number === tokenOrSlug,
  )
  if (!found) {
    throw new ApiError(404, 'QR meja tidak dikenali. Pilih meja dari halaman utama.')
  }
  return found
}

export async function createCustomerSession(payload: {
  table_token?: string
  table_slug?: string
}): Promise<{ session_token: string; session_expires_at: string; table: TableInfo }> {
  const key = payload.table_token || payload.table_slug || 'teduh-meja-01'
  const table = await getTableByToken(key)
  return {
    session_token: `demo-session-${table.token}`,
    session_expires_at: new Date(Date.now() + 6 * 3600_000).toISOString(),
    table,
  }
}

export async function getPublicMenuData(): Promise<PublicMenuResponse> {
  const db = loadDemoDb()
  return {
    store: db.store,
    categories: db.categories,
  }
}

export async function getPublicMenu(): Promise<MenuCategory[]> {
  return loadDemoDb().categories
}

export async function createOrder(
  payload: CreateOrderRequest,
  _customerSessionToken?: string,
): Promise<CreateOrderResponse> {
  await delay(220)
  try {
    return demoCreateOrder(payload)
  } catch (err) {
    throw new ApiError(400, err instanceof Error ? err.message : 'Gagal membuat pesanan.')
  }
}

export async function getOrderByCode(
  code: string,
  _tableToken?: string,
  _customerSessionToken?: string,
): Promise<Order> {
  const db = loadDemoDb()
  const found = db.orders.find((o) => o.code.toLowerCase() === code.toLowerCase())
  if (!found) {
    throw new ApiError(404, 'Kode pesanan tidak ditemukan.')
  }
  return found
}

/* ==================== KASIR / ADMIN / OWNER / DAPUR API ==================== */

export async function loginAdmin(payload: AuthLoginRequest): Promise<AuthLoginResponse> {
  await delay(180)
  const db = loadDemoDb()
  const uname = payload.username.trim().toLowerCase()
  const matched = db.users.find((u) => u.username.toLowerCase() === uname)
  if (!matched) {
    throw new ApiError(401, 'Username tidak ditemukan. Gunakan owner, kasir, atau dapur.')
  }
  return {
    token: `demo-jwt:${matched.username}:${matched.role}`,
    username: matched.username,
    role: matched.role,
    tenant_id: 1,
    tenant_slug: 'kopiteduh',
  }
}

export async function getMe(): Promise<AuthUser> {
  const token = getAuthToken('kopiteduh') || getAuthToken('selforder') || ''
  const parts = token.split(':')
  if (parts[0] === 'demo-jwt' && parts[1]) {
    return {
      id: 1,
      username: parts[1],
      role: parts[2] || 'owner',
      tenant_id: 1,
      tenant_slug: 'kopiteduh',
    }
  }
  return {
    id: 1,
    username: 'owner',
    role: 'owner',
    tenant_id: 1,
    tenant_slug: 'kopiteduh',
  }
}

export async function uploadMenuImage(
  file: File,
): Promise<{ image_url: string; object_key?: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      resolve({ image_url: String(reader.result || '') })
    }
    reader.onerror = () => reject(new ApiError(400, 'Gagal membaca gambar.'))
    reader.readAsDataURL(file)
  })
}

export async function getSalesHistory(
  params: SalesHistoryParams = {},
): Promise<SalesHistoryResponse> {
  return demoGetSalesHistory(params)
}

export async function getDailyRecap(date?: string): Promise<DailyRecapResponse> {
  return demoGetDailyRecap(date)
}

export async function getAdminOrders(status?: string): Promise<Order[]> {
  const db = loadDemoDb()
  if (!status) return db.orders
  return db.orders.filter((o) => o.status === status)
}

export async function updateOrderStatus(
  id: number | string,
  status: OrderStatus,
): Promise<Order> {
  await delay(100)
  return demoUpdateOrderStatus(id, status)
}

export async function markOrderPrinted(
  id: number | string,
  options?: { reprint?: boolean },
): Promise<MarkOrderPrintedResponse> {
  return demoMarkOrderPrinted(id, options)
}

export async function createMenuItem(payload: MenuItemPayload): Promise<MenuItem> {
  await delay(120)
  return demoCreateMenuItem(payload)
}

export async function updateMenuItem(
  id: number | string,
  payload: Partial<MenuItemPayload>,
): Promise<MenuItem> {
  await delay(120)
  return demoUpdateMenuItem(id, payload)
}

export async function deleteMenuItem(id: number | string): Promise<void> {
  demoDeleteMenuItem(id)
}

export async function toggleMenuItemAvailability(
  id: number | string,
  isAvailable: boolean,
): Promise<MenuItem> {
  return demoUpdateMenuItem(id, { is_available: isAvailable })
}

export async function createAdminCategory(payload: {
  name: string
  subtitle?: string
  sort_order?: number
}): Promise<MenuCategory> {
  return demoCreateCategory(payload)
}

export async function deleteAdminCategory(id: number | string): Promise<void> {
  demoDeleteCategory(id)
}

export async function getAdminTables(): Promise<TableInfo[]> {
  return loadDemoDb().tables
}

export async function createAdminTable(payload: { number: string }): Promise<TableInfo> {
  return demoCreateTable(payload.number)
}

export async function deleteAdminTable(id: number | string): Promise<void> {
  demoDeleteTable(id)
}

export async function getAdminUsers(): Promise<AdminUser[]> {
  return loadDemoDb().users
}

export async function createAdminUser(payload: CreateUserPayload): Promise<AdminUser> {
  return demoCreateUser(payload)
}

export async function deleteAdminUser(id: number | string): Promise<void> {
  demoDeleteUser(id)
}

/* ==================== WEB PUSH STUBS (DEMO) ==================== */

export interface PushSubscriptionPayload {
  endpoint: string
  table_token?: string
  keys: {
    p256dh: string
    auth: string
  }
}

export async function getVapidPublicKey(): Promise<string> {
  return ''
}

export async function subscribeStaffPush(
  _payload: PushSubscriptionPayload,
): Promise<{ ok: boolean }> {
  return { ok: true }
}

export async function unsubscribeStaffPush(_endpoint: string): Promise<{ ok: boolean }> {
  return { ok: true }
}

export async function subscribeCustomerOrderPush(
  _orderCode: string,
  _payload: PushSubscriptionPayload,
  _customerSessionToken?: string,
): Promise<{ ok: boolean }> {
  return { ok: true }
}
