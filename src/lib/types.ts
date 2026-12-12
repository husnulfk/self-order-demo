export type OrderStatus =
  | 'pending_payment'
  | 'paid'
  | 'preparing'
  | 'ready'
  | 'completed'
  | 'expired'
  | 'cancelled'

export type StaffRole = 'owner' | 'admin' | 'cashier' | 'kitchen'

export interface StoreTenantInfo {
  id: number
  slug: string
  name: string
}

export interface StoreInfo {
  name: string
  tagline: string
  instagram: string
  whatsapp: string
  promo_title: string
  promo_subtitle: string
  tenant?: StoreTenantInfo
}

export interface TableInfo {
  id: number
  tenant_id?: number
  tenant_slug?: string
  number: string
  slug?: string
  token: string
  is_active: boolean
  qr_url?: string
  session_token?: string
  session_expires_at?: string
  created_at?: string
}

export interface MenuVariant {
  id: number
  menu_item_id: number
  name: string
  price: number
  sort_order?: number
  is_available: boolean
}

export interface MenuItem {
  id: number
  category_id: number
  name: string
  description?: string
  /** Harga disimpan sebagai integer rupiah (tanpa desimal). Untuk item bervarian, harga awal. */
  price: number
  image_url?: string
  badge?: string
  sort_order?: number
  allow_cheese_upgrade?: boolean
  cheese_upgrade_price?: number
  cheese_upgrade_label?: string
  cheese_upgrade_per_pcs?: boolean
  cheese_upgrade_max_pcs?: number
  is_available: boolean
  variants?: MenuVariant[]
}

export interface MenuCategory {
  id: number
  name: string
  subtitle?: string
  sort_order?: number
  items: MenuItem[]
}

export interface PublicMenuResponse {
  store?: StoreInfo
  categories: MenuCategory[]
}

export interface CartItem {
  lineKey: string
  menuItem: MenuItem
  variant?: MenuVariant
  cheeseUpgrade: boolean
  cheeseUpgradeQty: number
  unitPrice: number
  qty: number
  note: string
}

export interface OrderItemInput {
  menu_item_id: number
  variant_id?: number
  cheese_upgrade?: boolean
  cheese_upgrade_qty?: number
  qty: number
  note?: string
}

export interface CreateOrderRequest {
  table_token: string
  items: OrderItemInput[]
}

export interface CreateOrderResponse {
  code: string
  total: number
  qr_string: string
  qr_payment_id?: string
  qr_code_url?: string
  expires_at: string
  status: OrderStatus
}

export interface OrderItem {
  id: number
  menu_item_id: number
  variant_id?: number
  variant_name?: string
  addons_summary?: string
  unit_addon_price?: number
  name: string
  price: number
  qty: number
  note?: string
}

export interface Order {
  id: number
  tenant_id?: number
  code: string
  table_id: number
  table_number: string
  status: OrderStatus
  total: number
  qr_string?: string
  qr_payment_id?: string
  qr_code_url?: string
  expires_at?: string
  paid_at?: string | null
  printed_at?: string | null
  print_count?: number
  items: OrderItem[]
  created_at: string
  updated_at?: string
}

export type ReceiptPaperWidth = '58mm' | '80mm'
export type PrintMode = 'android_bridge' | 'browser'

export interface MarkOrderPrintedResponse {
  printed: boolean
  already_printed: boolean
  reprint: boolean
  order: Order
}

export interface AuthUser {
  id?: number
  username: string
  role?: StaffRole | string
  tenant_id?: number
  tenant_slug?: string
}

export interface AdminUser {
  id: number
  username: string
  role: StaffRole | string
  created_at: string
}

export interface CreateUserPayload {
  username: string
  password: string
  role?: StaffRole
}

export interface AuthLoginRequest {
  username: string
  password: string
}

export interface AuthLoginResponse {
  token: string
  role?: string
  username?: string
  name?: string
  tenant_id?: number
  tenant_slug?: string
}

export interface MenuVariantPayload {
  name: string
  price: number
  sort_order?: number
  is_available?: boolean
}

export interface MenuItemPayload {
  category_id: number
  name: string
  description?: string
  price: number
  image_url?: string
  badge?: string
  sort_order?: number
  allow_cheese_upgrade?: boolean
  cheese_upgrade_price?: number
  cheese_upgrade_label?: string
  cheese_upgrade_per_pcs?: boolean
  cheese_upgrade_max_pcs?: number
  is_available?: boolean
  variants?: MenuVariantPayload[]
}

export interface SalesHistoryParams {
  from?: string
  to?: string
  status?: string
  q?: string
  page?: number
  limit?: number
}

export interface SalesHistoryPagination {
  page: number
  limit: number
  total_items: number
  total_pages: number
}

export interface SalesHistorySummary {
  total_orders: number
  total_revenue: number
  total_items_sold: number
}

export interface SalesHistoryResponse {
  items: Order[]
  pagination: SalesHistoryPagination
  summary: SalesHistorySummary
}

export interface DailyRecapSummary {
  gross_sales: number
  net_sales: number
  paid_orders: number
  completed_orders: number
  in_progress_orders: number
  cancelled_or_expired_orders: number
  pending_payment_orders: number
  lost_revenue: number
  total_items_sold: number
  average_order_value: number
  peak_hour: string
}

export interface DailyRecapPaymentBreakdown {
  method: string
  order_count: number
  total_amount: number
}

export interface DailyRecapCategoryBreakdown {
  category_name: string
  qty_sold: number
  revenue: number
  percentage: number
}

export interface DailyRecapItemBreakdown {
  menu_item_id: number
  name: string
  category_name: string
  qty_sold: number
  revenue: number
}

export interface DailyRecapHourlyBreakdown {
  hour: number
  label: string
  order_count: number
  revenue: number
}

export interface DailyRecapTableBreakdown {
  table_number: string
  order_count: number
  revenue: number
}

export interface DailyRecapResponse {
  date: string
  timezone: string
  generated_at: string
  generated_by: string
  summary: DailyRecapSummary
  payment_breakdown: DailyRecapPaymentBreakdown[]
  category_breakdown: DailyRecapCategoryBreakdown[]
  item_breakdown: DailyRecapItemBreakdown[]
  hourly_breakdown: DailyRecapHourlyBreakdown[]
  table_breakdown: DailyRecapTableBreakdown[]
}
