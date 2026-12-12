import type {
  AdminUser,
  CreateOrderRequest,
  CreateOrderResponse,
  CreateUserPayload,
  DailyRecapResponse,
  MarkOrderPrintedResponse,
  MenuCategory,
  MenuItem,
  MenuItemPayload,
  Order,
  OrderItem,
  OrderStatus,
  SalesHistoryParams,
  SalesHistoryResponse,
  StoreInfo,
  TableInfo,
} from './types'

const STORAGE_KEY = 'kopi_teduh_demo_db_v1'

export interface DemoDatabase {
  store: StoreInfo
  categories: MenuCategory[]
  tables: TableInfo[]
  orders: Order[]
  users: AdminUser[]
  nextCategoryId: number
  nextItemId: number
  nextVariantId: number
  nextTableId: number
  nextOrderId: number
  nextOrderItemId: number
  nextUserId: number
}

export const DEMO_STORE: StoreInfo = {
  name: 'Kopi Teduh',
  tagline: 'Kedai Kopi & Roti Harian',
  instagram: '@kopiteduh.id',
  whatsapp: '0812-8840-2190',
  promo_title: 'Oat Milk & Extra Shot',
  promo_subtitle: 'Tersedia untuk semua menu espresso dan matcha.',
  tenant: {
    id: 1,
    slug: 'kopiteduh',
    name: 'Kopi Teduh',
  },
}

function makeSeedCategories(): MenuCategory[] {
  return [
    {
      id: 1,
      name: 'Signature',
      subtitle: 'Racikan khas Kopi Teduh yang paling sering dipesan',
      sort_order: 1,
      items: [
        {
          id: 101,
          category_id: 1,
          name: 'Es Kopi Susu Teduh',
          description:
            'Espresso house blend Arabika Gayo, susu segar dingin, dan gula aren organik racikan rumah.',
          price: 24000,
          image_url: '/menu/kopi-susu-teduh.jpg',
          badge: 'Favorit Meja',
          sort_order: 1,
          allow_cheese_upgrade: true,
          cheese_upgrade_price: 6000,
          cheese_upgrade_label: 'Extra Espresso Shot',
          is_available: true,
          variants: [
            { id: 1001, menu_item_id: 101, name: 'Regular 250ml', price: 24000, sort_order: 1, is_available: true },
            { id: 1002, menu_item_id: 101, name: 'Large 350ml', price: 29000, sort_order: 2, is_available: true },
          ],
        },
        {
          id: 102,
          category_id: 1,
          name: 'Pandan Oat Latte',
          description:
            'Espresso lembut dipadukan sirup daun pandan asli dan oat milk creamy yang harum.',
          price: 30000,
          image_url: '/menu/pandan-oat-latte.jpg',
          badge: 'Racikan Baru',
          sort_order: 2,
          allow_cheese_upgrade: true,
          cheese_upgrade_price: 6000,
          cheese_upgrade_label: 'Extra Espresso Shot',
          is_available: true,
          variants: [
            { id: 1003, menu_item_id: 102, name: 'Iced', price: 32000, sort_order: 1, is_available: true },
            { id: 1004, menu_item_id: 102, name: 'Hot', price: 30000, sort_order: 2, is_available: true },
          ],
        },
        {
          id: 103,
          category_id: 1,
          name: 'Butterscotch Sea Salt Latte',
          description:
            'Kopi susu dengan saus butterscotch karamel dan lapisan krim sea salt gurih di atasnya.',
          price: 32000,
          image_url: '/menu/butterscotch-latte.jpg',
          sort_order: 3,
          allow_cheese_upgrade: true,
          cheese_upgrade_price: 6000,
          cheese_upgrade_label: 'Extra Espresso Shot',
          is_available: true,
          variants: [
            { id: 1005, menu_item_id: 103, name: 'Iced', price: 34000, sort_order: 1, is_available: true },
            { id: 1006, menu_item_id: 103, name: 'Hot', price: 32000, sort_order: 2, is_available: true },
          ],
        },
      ],
    },
    {
      id: 2,
      name: 'Espresso & Manual Brew',
      subtitle: 'Biji sangrai medium dari roastery lokal tiap pekan',
      sort_order: 2,
      items: [
        {
          id: 201,
          category_id: 2,
          name: 'Caffe Latte',
          description:
            'Double ristretto dengan microfoam susu segar yang halus dan seimbang.',
          price: 28000,
          image_url: '/menu/caffe-latte.jpg',
          sort_order: 1,
          allow_cheese_upgrade: true,
          cheese_upgrade_price: 8000,
          cheese_upgrade_label: 'Ganti Oat Milk',
          is_available: true,
          variants: [
            { id: 2001, menu_item_id: 201, name: 'Hot', price: 28000, sort_order: 1, is_available: true },
            { id: 2002, menu_item_id: 201, name: 'Iced', price: 30000, sort_order: 2, is_available: true },
          ],
        },
        {
          id: 202,
          category_id: 2,
          name: 'Americano',
          description:
            'Double shot espresso house blend Arabika Gayo & Flores dengan aftertaste cokelat bersih.',
          price: 22000,
          image_url: '/menu/americano.jpg',
          sort_order: 2,
          is_available: true,
          variants: [
            { id: 2003, menu_item_id: 202, name: 'Iced', price: 24000, sort_order: 1, is_available: true },
            { id: 2004, menu_item_id: 202, name: 'Hot', price: 22000, sort_order: 2, is_available: true },
          ],
        },
        {
          id: 203,
          category_id: 2,
          name: 'V60 Single Origin',
          description:
            'Seduh manual Arabika Bali Kintamani washed, aroma jeruk manis dan teh hitam.',
          price: 32000,
          image_url: '/menu/v60-single-origin.jpg',
          badge: 'Pilihan Barista',
          sort_order: 3,
          is_available: true,
        },
      ],
    },
    {
      id: 3,
      name: 'Non-Kopi',
      subtitle: 'Teh ceremonial, cokelat pekat, dan minuman segar',
      sort_order: 3,
      items: [
        {
          id: 301,
          category_id: 3,
          name: 'Uji Matcha Latte',
          description:
            'Bubuk matcha grade ceremonial dari Uji, Jepang, dikocok segar bersama susu pilihan.',
          price: 30000,
          image_url: '/menu/uji-matcha-latte.jpg',
          badge: 'Terlaris',
          sort_order: 1,
          allow_cheese_upgrade: true,
          cheese_upgrade_price: 8000,
          cheese_upgrade_label: 'Ganti Oat Milk',
          is_available: true,
          variants: [
            { id: 3001, menu_item_id: 301, name: 'Iced', price: 32000, sort_order: 1, is_available: true },
            { id: 3002, menu_item_id: 301, name: 'Hot', price: 30000, sort_order: 2, is_available: true },
          ],
        },
        {
          id: 302,
          category_id: 3,
          name: 'Dark Chocolate Belgia',
          description:
            'Cokelat hitam 70% pekat tanpa pemanis berlebih, lembut dan mengenyangkan.',
          price: 28000,
          image_url: '/menu/dark-chocolate.jpg',
          sort_order: 2,
          allow_cheese_upgrade: true,
          cheese_upgrade_price: 8000,
          cheese_upgrade_label: 'Ganti Oat Milk',
          is_available: true,
          variants: [
            { id: 3003, menu_item_id: 302, name: 'Iced', price: 30000, sort_order: 1, is_available: true },
            { id: 3004, menu_item_id: 302, name: 'Hot', price: 28000, sort_order: 2, is_available: true },
          ],
        },
        {
          id: 303,
          category_id: 3,
          name: 'Lychee Yuzu Sparkle',
          description:
            'Soda sitrus yuzu dingin dengan buah leci utuh dan daun mint segar.',
          price: 26000,
          image_url: '/menu/lychee-yuzu.jpg',
          sort_order: 3,
          is_available: true,
        },
      ],
    },
    {
      id: 4,
      name: 'Pastry & Bakery',
      subtitle: 'Dipanggang hangat setiap pagi di dapur kami',
      sort_order: 4,
      items: [
        {
          id: 401,
          category_id: 4,
          name: 'Butter Croissant',
          description:
            'Pastry berlapis renyah dengan mentega Prancis, lembut di dalam dan harum saat dihangatkan.',
          price: 24000,
          image_url: '/menu/butter-croissant.jpg',
          badge: 'Fresh Oven',
          sort_order: 1,
          is_available: true,
        },
        {
          id: 402,
          category_id: 4,
          name: 'Pain au Chocolat',
          description:
            'Adonan croissant renyah berisi dua batang dark chocolate yang meleleh hangat.',
          price: 28000,
          image_url: '/menu/pain-au-chocolat.jpg',
          sort_order: 2,
          is_available: true,
        },
        {
          id: 403,
          category_id: 4,
          name: 'Burnt Basque Cheesecake',
          description:
            'Cheesecake panggang suhu tinggi dengan bagian tengah creamy dan karamel tipis di permukaan.',
          price: 38000,
          image_url: '/menu/basque-cheesecake.jpg',
          badge: 'Favorit',
          sort_order: 3,
          is_available: true,
        },
      ],
    },
  ]
}

function makeSeedTables(): TableInfo[] {
  const now = new Date().toISOString()
  return [
    { id: 1, number: '01', slug: 'meja-01', token: 'teduh-meja-01', is_active: true, created_at: now },
    { id: 2, number: '02', slug: 'meja-02', token: 'teduh-meja-02', is_active: true, created_at: now },
    { id: 3, number: '03', slug: 'meja-03', token: 'teduh-meja-03', is_active: true, created_at: now },
    { id: 4, number: '04', slug: 'meja-04', token: 'teduh-meja-04', is_active: true, created_at: now },
    { id: 5, number: '05', slug: 'meja-05', token: 'teduh-meja-05', is_active: true, created_at: now },
    { id: 6, number: '06', slug: 'meja-06', token: 'teduh-meja-06', is_active: true, created_at: now },
  ]
}

function makeSeedOrders(): Order[] {
  const now = Date.now()
  const minsAgo = (m: number) => new Date(now - m * 60_000).toISOString()
  return [
    {
      id: 1001,
      code: 'KT-0412',
      table_id: 2,
      table_number: '02',
      status: 'paid',
      total: 86000,
      paid_at: minsAgo(4),
      created_at: minsAgo(5),
      updated_at: minsAgo(4),
      print_count: 0,
      items: [
        {
          id: 9001,
          menu_item_id: 101,
          variant_id: 1002,
          variant_name: 'Large 350ml',
          name: 'Es Kopi Susu Teduh (Large 350ml)',
          price: 29000,
          qty: 2,
          note: 'Less sugar',
        },
        {
          id: 9002,
          menu_item_id: 402,
          name: 'Pain au Chocolat',
          price: 28000,
          qty: 1,
          note: 'Tolong dihangatkan',
        },
      ],
    },
    {
      id: 1002,
      code: 'KT-0411',
      table_id: 4,
      table_number: '04',
      status: 'preparing',
      total: 102000,
      paid_at: minsAgo(11),
      printed_at: minsAgo(10),
      print_count: 1,
      created_at: minsAgo(12),
      updated_at: minsAgo(8),
      items: [
        {
          id: 9003,
          menu_item_id: 102,
          variant_id: 1003,
          variant_name: 'Iced',
          name: 'Pandan Oat Latte (Iced)',
          price: 32000,
          qty: 1,
        },
        {
          id: 9004,
          menu_item_id: 301,
          variant_id: 3001,
          variant_name: 'Iced',
          name: 'Uji Matcha Latte (Iced)',
          price: 32000,
          qty: 1,
          note: 'Sedikit es',
        },
        {
          id: 9005,
          menu_item_id: 403,
          name: 'Burnt Basque Cheesecake',
          price: 38000,
          qty: 1,
        },
      ],
    },
    {
      id: 1003,
      code: 'KT-0410',
      table_id: 1,
      table_number: '01',
      status: 'ready',
      total: 62000,
      paid_at: minsAgo(22),
      printed_at: minsAgo(21),
      print_count: 1,
      created_at: minsAgo(24),
      updated_at: minsAgo(3),
      items: [
        {
          id: 9006,
          menu_item_id: 401,
          name: 'Butter Croissant',
          price: 24000,
          qty: 1,
        },
        {
          id: 9007,
          menu_item_id: 403,
          name: 'Burnt Basque Cheesecake',
          price: 38000,
          qty: 1,
        },
      ],
    },
    {
      id: 1004,
      code: 'KT-0409',
      table_id: 5,
      table_number: '05',
      status: 'completed',
      total: 90000,
      paid_at: minsAgo(68),
      printed_at: minsAgo(67),
      print_count: 1,
      created_at: minsAgo(70),
      updated_at: minsAgo(45),
      items: [
        {
          id: 9008,
          menu_item_id: 201,
          variant_id: 2001,
          variant_name: 'Hot',
          name: 'Caffe Latte (Hot)',
          price: 28000,
          qty: 1,
        },
        {
          id: 9009,
          menu_item_id: 103,
          variant_id: 1005,
          variant_name: 'Iced',
          name: 'Butterscotch Sea Salt Latte (Iced)',
          price: 34000,
          qty: 1,
        },
        {
          id: 9010,
          menu_item_id: 402,
          name: 'Pain au Chocolat',
          price: 28000,
          qty: 1,
        },
      ],
    },
    {
      id: 1005,
      code: 'KT-0408',
      table_id: 3,
      table_number: '03',
      status: 'completed',
      total: 82000,
      paid_at: minsAgo(125),
      printed_at: minsAgo(124),
      print_count: 1,
      created_at: minsAgo(128),
      updated_at: minsAgo(100),
      items: [
        {
          id: 9011,
          menu_item_id: 203,
          name: 'V60 Single Origin',
          price: 32000,
          qty: 1,
        },
        {
          id: 9012,
          menu_item_id: 303,
          name: 'Lychee Yuzu Sparkle',
          price: 26000,
          qty: 1,
        },
        {
          id: 9013,
          menu_item_id: 202,
          variant_id: 2003,
          variant_name: 'Iced',
          name: 'Americano (Iced)',
          price: 24000,
          qty: 1,
        },
      ],
    },
  ]
}

function makeSeedUsers(): AdminUser[] {
  const created = new Date(Date.now() - 86_400_000 * 30).toISOString()
  return [
    { id: 1, username: 'owner', role: 'owner', created_at: created },
    { id: 2, username: 'kasir', role: 'cashier', created_at: created },
    { id: 3, username: 'dapur', role: 'kitchen', created_at: created },
  ]
}

function createInitialDb(): DemoDatabase {
  return {
    store: DEMO_STORE,
    categories: makeSeedCategories(),
    tables: makeSeedTables(),
    orders: makeSeedOrders(),
    users: makeSeedUsers(),
    nextCategoryId: 10,
    nextItemId: 600,
    nextVariantId: 6000,
    nextTableId: 10,
    nextOrderId: 1050,
    nextOrderItemId: 9500,
    nextUserId: 10,
  }
}

export function loadDemoDb(): DemoDatabase {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) {
      const fresh = createInitialDb()
      saveDemoDb(fresh)
      return fresh
    }
    return JSON.parse(raw) as DemoDatabase
  } catch {
    return createInitialDb()
  }
}

export function saveDemoDb(db: DemoDatabase): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(db))
  } catch {
    // Ignore storage quota errors in private mode
  }
}

export function resetDemoDb(): DemoDatabase {
  const fresh = createInitialDb()
  saveDemoDb(fresh)
  return fresh
}

function generateOrderCode(nextId: number): string {
  return `KT-${String(nextId).padStart(4, '0')}`
}

function findMenuItemInDb(db: DemoDatabase, itemId: number): { category: MenuCategory; item: MenuItem } | null {
  for (const cat of db.categories) {
    const item = cat.items.find((it) => it.id === itemId)
    if (item) return { category: cat, item }
  }
  return null
}

export function demoCreateOrder(payload: CreateOrderRequest): CreateOrderResponse {
  const db = loadDemoDb()
  const table = db.tables.find(
    (t) => t.token === payload.table_token || t.slug === payload.table_token,
  )
  if (!table || !table.is_active) {
    throw new Error('Meja tidak ditemukan atau sedang nonaktif.')
  }
  if (!payload.items.length) {
    throw new Error('Keranjang masih kosong.')
  }

  const orderItems: OrderItem[] = []
  let total = 0

  for (const entry of payload.items) {
    const found = findMenuItemInDb(db, entry.menu_item_id)
    if (!found || !found.item.is_available) {
      throw new Error('Salah satu menu sudah habis. Perbarui keranjang Anda.')
    }
    const { item } = found
    const variant = entry.variant_id
      ? item.variants?.find((v) => v.id === entry.variant_id)
      : undefined
    const basePrice = variant ? variant.price : item.price
    const addonUnit =
      entry.cheese_upgrade && item.allow_cheese_upgrade && (item.cheese_upgrade_price ?? 0) > 0
        ? (item.cheese_upgrade_price ?? 0) * (item.cheese_upgrade_per_pcs ? Math.max(1, entry.cheese_upgrade_qty ?? 1) : 1)
        : 0
    const unitPrice = basePrice + addonUnit
    const qty = Math.max(1, entry.qty)
    total += unitPrice * qty

    const nameParts = [item.name]
    if (variant) nameParts.push(`(${variant.name})`)
    const addonSummary =
      addonUnit > 0
        ? `+ ${item.cheese_upgrade_label || 'Tambahan'}`
        : undefined
    if (addonSummary) nameParts.push(addonSummary)

    orderItems.push({
      id: db.nextOrderItemId++,
      menu_item_id: item.id,
      variant_id: variant?.id,
      variant_name: variant?.name,
      addons_summary: addonSummary,
      unit_addon_price: addonUnit || undefined,
      name: nameParts.join(' '),
      price: unitPrice,
      qty,
      note: entry.note?.trim() || undefined,
    })
  }

  const id = db.nextOrderId++
  const code = generateOrderCode(id)
  const now = new Date()
  const expiresAt = new Date(now.getTime() + 15 * 60_000).toISOString()
  const qrString = `00020101021226580014ID.KOPITEDUH.DEMO01189360050300000898740210${code}5204581253033605406${total}5802ID5910KOPI TEDUH6007BANDUNG6304DEMO`

  const order: Order = {
    id,
    code,
    table_id: table.id,
    table_number: table.number,
    status: 'pending_payment',
    total,
    qr_string: qrString,
    expires_at: expiresAt,
    paid_at: null,
    printed_at: null,
    print_count: 0,
    items: orderItems,
    created_at: now.toISOString(),
    updated_at: now.toISOString(),
  }

  db.orders.unshift(order)
  saveDemoDb(db)

  return {
    code: order.code,
    total: order.total,
    qr_string: qrString,
    expires_at: expiresAt,
    status: order.status,
  }
}

export function demoUpdateOrderStatus(idOrCode: number | string, status: OrderStatus): Order {
  const db = loadDemoDb()
  const target = db.orders.find(
    (o) => String(o.id) === String(idOrCode) || o.code.toLowerCase() === String(idOrCode).toLowerCase(),
  )
  if (!target) {
    throw new Error('Pesanan tidak ditemukan.')
  }
  target.status = status
  if (status === 'paid' && !target.paid_at) {
    target.paid_at = new Date().toISOString()
  }
  target.updated_at = new Date().toISOString()
  saveDemoDb(db)
  return target
}

export function demoMarkOrderPrinted(
  id: number | string,
  options?: { reprint?: boolean },
): MarkOrderPrintedResponse {
  const db = loadDemoDb()
  const target = db.orders.find((o) => String(o.id) === String(id))
  if (!target) throw new Error('Pesanan tidak ditemukan.')
  const already = Boolean(target.printed_at)
  target.printed_at = new Date().toISOString()
  target.print_count = (target.print_count ?? 0) + 1
  saveDemoDb(db)
  return {
    printed: true,
    already_printed: already,
    reprint: Boolean(options?.reprint),
    order: target,
  }
}

export function demoCreateMenuItem(payload: MenuItemPayload): MenuItem {
  const db = loadDemoDb()
  const cat = db.categories.find((c) => c.id === payload.category_id)
  if (!cat) throw new Error('Kategori tidak ditemukan.')
  const itemId = db.nextItemId++
  const newItem: MenuItem = {
    id: itemId,
    category_id: payload.category_id,
    name: payload.name,
    description: payload.description,
    price: payload.price,
    image_url: payload.image_url,
    badge: payload.badge,
    sort_order: payload.sort_order ?? cat.items.length + 1,
    allow_cheese_upgrade: payload.allow_cheese_upgrade,
    cheese_upgrade_price: payload.cheese_upgrade_price,
    cheese_upgrade_label: payload.cheese_upgrade_label,
    cheese_upgrade_per_pcs: payload.cheese_upgrade_per_pcs,
    cheese_upgrade_max_pcs: payload.cheese_upgrade_max_pcs,
    is_available: payload.is_available ?? true,
    variants: (payload.variants ?? []).map((v, idx) => ({
      id: db.nextVariantId++,
      menu_item_id: itemId,
      name: v.name,
      price: v.price,
      sort_order: v.sort_order ?? idx + 1,
      is_available: v.is_available ?? true,
    })),
  }
  cat.items.push(newItem)
  saveDemoDb(db)
  return newItem
}

export function demoUpdateMenuItem(id: number | string, payload: Partial<MenuItemPayload>): MenuItem {
  const db = loadDemoDb()
  let foundCat: MenuCategory | null = null
  let foundIdx = -1
  for (const cat of db.categories) {
    const idx = cat.items.findIndex((it) => String(it.id) === String(id))
    if (idx !== -1) {
      foundCat = cat
      foundIdx = idx
      break
    }
  }
  if (!foundCat || foundIdx === -1) throw new Error('Menu tidak ditemukan.')
  const current = foundCat.items[foundIdx]
  const updated: MenuItem = {
    ...current,
    ...payload,
    variants: payload.variants
      ? payload.variants.map((v, idx) => ({
          id: db.nextVariantId++,
          menu_item_id: current.id,
          name: v.name,
          price: v.price,
          sort_order: v.sort_order ?? idx + 1,
          is_available: v.is_available ?? true,
        }))
      : current.variants,
  }

  if (payload.category_id && payload.category_id !== foundCat.id) {
    foundCat.items.splice(foundIdx, 1)
    const nextCat = db.categories.find((c) => c.id === payload.category_id)
    if (nextCat) nextCat.items.push(updated)
  } else {
    foundCat.items[foundIdx] = updated
  }
  saveDemoDb(db)
  return updated
}

export function demoDeleteMenuItem(id: number | string): void {
  const db = loadDemoDb()
  for (const cat of db.categories) {
    const idx = cat.items.findIndex((it) => String(it.id) === String(id))
    if (idx !== -1) {
      cat.items.splice(idx, 1)
      saveDemoDb(db)
      return
    }
  }
}

export function demoCreateCategory(payload: {
  name: string
  subtitle?: string
  sort_order?: number
}): MenuCategory {
  const db = loadDemoDb()
  const cat: MenuCategory = {
    id: db.nextCategoryId++,
    name: payload.name,
    subtitle: payload.subtitle,
    sort_order: payload.sort_order ?? db.categories.length + 1,
    items: [],
  }
  db.categories.push(cat)
  saveDemoDb(db)
  return cat
}

export function demoDeleteCategory(id: number | string): void {
  const db = loadDemoDb()
  db.categories = db.categories.filter((c) => String(c.id) !== String(id))
  saveDemoDb(db)
}

export function demoCreateTable(number: string): TableInfo {
  const db = loadDemoDb()
  const clean = number.trim()
  const slug = `meja-${clean.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`
  const table: TableInfo = {
    id: db.nextTableId++,
    number: clean,
    slug,
    token: `teduh-${slug}-${Math.random().toString(36).slice(2, 6)}`,
    is_active: true,
    created_at: new Date().toISOString(),
  }
  db.tables.push(table)
  saveDemoDb(db)
  return table
}

export function demoDeleteTable(id: number | string): void {
  const db = loadDemoDb()
  db.tables = db.tables.filter((t) => String(t.id) !== String(id))
  saveDemoDb(db)
}

export function demoCreateUser(payload: CreateUserPayload): AdminUser {
  const db = loadDemoDb()
  const user: AdminUser = {
    id: db.nextUserId++,
    username: payload.username.trim(),
    role: payload.role ?? 'cashier',
    created_at: new Date().toISOString(),
  }
  db.users.push(user)
  saveDemoDb(db)
  return user
}

export function demoDeleteUser(id: number | string): void {
  const db = loadDemoDb()
  db.users = db.users.filter((u) => String(u.id) !== String(id))
  saveDemoDb(db)
}

export function demoGetSalesHistory(params: SalesHistoryParams = {}): SalesHistoryResponse {
  const db = loadDemoDb()
  let filtered = [...db.orders]

  if (params.status) {
    filtered = filtered.filter((o) => o.status === params.status)
  }
  if (params.q) {
    const q = params.q.toLowerCase()
    filtered = filtered.filter(
      (o) =>
        o.code.toLowerCase().includes(q) ||
        o.table_number.toLowerCase().includes(q) ||
        o.items.some((it) => it.name.toLowerCase().includes(q)),
    )
  }
  if (params.from) {
    filtered = filtered.filter((o) => o.created_at.slice(0, 10) >= params.from!)
  }
  if (params.to) {
    filtered = filtered.filter((o) => o.created_at.slice(0, 10) <= params.to!)
  }

  const paidStatuses = new Set<OrderStatus>(['paid', 'preparing', 'ready', 'completed'])
  const revenueOrders = filtered.filter((o) => paidStatuses.has(o.status))
  const totalRevenue = revenueOrders.reduce((s, o) => s + o.total, 0)
  const totalItemsSold = revenueOrders.reduce(
    (s, o) => s + o.items.reduce((is, it) => is + it.qty, 0),
    0,
  )

  const page = Math.max(1, params.page ?? 1)
  const limit = Math.max(1, params.limit ?? 20)
  const start = (page - 1) * limit
  const items = filtered.slice(start, start + limit)

  return {
    items,
    pagination: {
      page,
      limit,
      total_items: filtered.length,
      total_pages: Math.max(1, Math.ceil(filtered.length / limit)),
    },
    summary: {
      total_orders: filtered.length,
      total_revenue: totalRevenue,
      total_items_sold: totalItemsSold,
    },
  }
}

export function demoGetDailyRecap(date?: string): DailyRecapResponse {
  const db = loadDemoDb()
  const targetDate = date || new Date().toISOString().slice(0, 10)
  const orders = db.orders
  const paidStatuses = new Set<OrderStatus>(['paid', 'preparing', 'ready', 'completed'])
  const paidOrders = orders.filter((o) => paidStatuses.has(o.status))
  const completedOrders = orders.filter((o) => o.status === 'completed')
  const inProgressOrders = orders.filter(
    (o) => o.status === 'paid' || o.status === 'preparing' || o.status === 'ready',
  )
  const pendingOrders = orders.filter((o) => o.status === 'pending_payment')
  const cancelledOrders = orders.filter(
    (o) => o.status === 'cancelled' || o.status === 'expired',
  )

  const grossSales = paidOrders.reduce((s, o) => s + o.total, 0)
  const lostRevenue = cancelledOrders.reduce((s, o) => s + o.total, 0)
  const totalItemsSold = paidOrders.reduce(
    (s, o) => s + o.items.reduce((acc, it) => acc + it.qty, 0),
    0,
  )

  const itemCatMap = new Map<number, string>()
  for (const cat of db.categories) {
    for (const it of cat.items) {
      itemCatMap.set(it.id, cat.name)
    }
  }

  const catTotals = new Map<string, { qty: number; revenue: number }>()
  const itemTotals = new Map<number, { name: string; category: string; qty: number; revenue: number }>()
  const hourTotals = new Map<number, { count: number; revenue: number }>()
  const tableTotals = new Map<string, { count: number; revenue: number }>()

  for (const order of paidOrders) {
    const h = new Date(order.created_at).getHours()
    const curH = hourTotals.get(h) ?? { count: 0, revenue: 0 }
    curH.count += 1
    curH.revenue += order.total
    hourTotals.set(h, curH)

    const curT = tableTotals.get(order.table_number) ?? { count: 0, revenue: 0 }
    curT.count += 1
    curT.revenue += order.total
    tableTotals.set(order.table_number, curT)

    for (const it of order.items) {
      const catName = itemCatMap.get(it.menu_item_id) ?? 'Lainnya'
      const lineRev = it.price * it.qty
      const curC = catTotals.get(catName) ?? { qty: 0, revenue: 0 }
      curC.qty += it.qty
      curC.revenue += lineRev
      catTotals.set(catName, curC)

      const curI = itemTotals.get(it.menu_item_id) ?? {
        name: it.name.split(' (')[0],
        category: catName,
        qty: 0,
        revenue: 0,
      }
      curI.qty += it.qty
      curI.revenue += lineRev
      itemTotals.set(it.menu_item_id, curI)
    }
  }

  let peakHour = '-'
  let maxHourRev = -1
  for (const [h, stats] of hourTotals.entries()) {
    if (stats.revenue > maxHourRev) {
      maxHourRev = stats.revenue
      peakHour = `${String(h).padStart(2, '0')}:00`
    }
  }

  return {
    date: targetDate,
    timezone: 'Asia/Jakarta',
    generated_at: new Date().toISOString(),
    generated_by: 'Demo Mode',
    summary: {
      gross_sales: grossSales,
      net_sales: grossSales,
      paid_orders: paidOrders.length,
      completed_orders: completedOrders.length,
      in_progress_orders: inProgressOrders.length,
      cancelled_or_expired_orders: cancelledOrders.length,
      pending_payment_orders: pendingOrders.length,
      lost_revenue: lostRevenue,
      total_items_sold: totalItemsSold,
      average_order_value: paidOrders.length ? Math.round(grossSales / paidOrders.length) : 0,
      peak_hour: peakHour,
    },
    payment_breakdown: [
      {
        method: 'QRIS',
        order_count: paidOrders.length,
        total_amount: grossSales,
      },
    ],
    category_breakdown: Array.from(catTotals.entries())
      .map(([category_name, stats]) => ({
        category_name,
        qty_sold: stats.qty,
        revenue: stats.revenue,
        percentage: grossSales > 0 ? Math.round((stats.revenue / grossSales) * 100) : 0,
      }))
      .sort((a, b) => b.revenue - a.revenue),
    item_breakdown: Array.from(itemTotals.entries())
      .map(([menu_item_id, stats]) => ({
        menu_item_id,
        name: stats.name,
        category_name: stats.category,
        qty_sold: stats.qty,
        revenue: stats.revenue,
      }))
      .sort((a, b) => b.qty_sold - a.qty_sold),
    hourly_breakdown: Array.from(hourTotals.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([hour, stats]) => ({
        hour,
        label: `${String(hour).padStart(2, '0')}:00`,
        order_count: stats.count,
        revenue: stats.revenue,
      })),
    table_breakdown: Array.from(tableTotals.entries())
      .map(([table_number, stats]) => ({
        table_number,
        order_count: stats.count,
        revenue: stats.revenue,
      }))
      .sort((a, b) => b.revenue - a.revenue),
  }
}
