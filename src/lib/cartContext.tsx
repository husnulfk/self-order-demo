import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import {
  cartStorageKey,
  clearLegacyGlobalCart,
  getStoredJson,
  setStoredJson,
} from './storage'
import type { CartItem, MenuItem, MenuVariant } from './types'

const MAX_NOTE_LENGTH = 120

export interface AddCartOptions {
  variant?: MenuVariant
  cheeseUpgrade?: boolean
  cheeseUpgradeQty?: number
  qty?: number
  note?: string
}

export function buildCartLineKey(
  menuItemId: number,
  variantId?: number,
  cheeseUpgrade = false,
  cheeseUpgradeQty = 0,
): string {
  const v = variantId ? `v${variantId}` : 'v0'
  const c = cheeseUpgrade ? `c${Math.max(1, cheeseUpgradeQty || 1)}` : 'c0'
  return `${menuItemId}:${v}:${c}`
}

export function computeCartUnitPrice(
  menuItem: MenuItem,
  variant?: MenuVariant,
  cheeseUpgrade = false,
  cheeseUpgradeQty = 1,
): number {
  const base = variant ? variant.price : menuItem.price
  if (!cheeseUpgrade || !menuItem.allow_cheese_upgrade || !menuItem.cheese_upgrade_price) {
    return base
  }
  const mult = menuItem.cheese_upgrade_per_pcs ? Math.max(1, cheeseUpgradeQty || 1) : 1
  return base + menuItem.cheese_upgrade_price * mult
}

function isValidCartItem(entry: unknown): entry is CartItem {
  if (!entry || typeof entry !== 'object') return false
  const record = entry as Record<string, unknown>
  const menuItem = record.menuItem
  if (!menuItem || typeof menuItem !== 'object') return false
  const m = menuItem as Record<string, unknown>

  const validMenu =
    typeof m.id === 'number' &&
    Number.isInteger(m.id) &&
    m.id > 0 &&
    typeof m.category_id === 'number' &&
    Number.isInteger(m.category_id) &&
    typeof m.name === 'string' &&
    m.name.length > 0 &&
    typeof m.price === 'number' &&
    Number.isInteger(m.price) &&
    m.price >= 0 &&
    typeof m.is_available === 'boolean'

  const validQty =
    typeof record.qty === 'number' &&
    Number.isInteger(record.qty) &&
    record.qty >= 1 &&
    record.qty <= 99

  const validNote = typeof record.note === 'string'

  return validMenu && validQty && validNote
}

function normalizeStoredItem(entry: CartItem): CartItem {
  const cheeseUpgrade = Boolean(entry.cheeseUpgrade)
  const cheeseUpgradeQty = cheeseUpgrade
    ? Math.max(1, Number(entry.cheeseUpgradeQty) || 1)
    : 0
  const variant = entry.variant
  const lineKey =
    typeof entry.lineKey === 'string' && entry.lineKey.length > 0
      ? entry.lineKey
      : buildCartLineKey(entry.menuItem.id, variant?.id, cheeseUpgrade, cheeseUpgradeQty)
  const unitPrice = computeCartUnitPrice(
    entry.menuItem,
    variant,
    cheeseUpgrade,
    cheeseUpgradeQty,
  )
  return {
    ...entry,
    lineKey,
    variant,
    cheeseUpgrade,
    cheeseUpgradeQty,
    unitPrice,
    note: entry.note.slice(0, MAX_NOTE_LENGTH),
  }
}

function loadTableCart(tableToken: string): CartItem[] {
  clearLegacyGlobalCart()
  if (!tableToken) return []
  const raw = getStoredJson<unknown>(cartStorageKey(tableToken), [])
  if (!Array.isArray(raw)) return []
  return raw.filter(isValidCartItem).map(normalizeStoredItem)
}

interface CartContextValue {
  items: CartItem[]
  totalItems: number
  totalPrice: number
  setActiveTableToken: (token: string) => void
  addItem: (menuItem: MenuItem, options?: AddCartOptions) => void
  updateQty: (lineKey: string, qty: number) => void
  updateNote: (lineKey: string, note: string) => void
  removeItem: (lineKey: string) => void
  restoreItem: (entry: CartItem, index?: number) => void
  clearCart: () => void
  getItemQty: (menuItemId: number) => number
  getSimpleLineKey: (menuItemId: number) => string
}

const CartContext = createContext<CartContextValue | null>(null)

export function CartProvider({ children }: { children: ReactNode }) {
  const [tableToken, setTableToken] = useState('')
  const [items, setItems] = useState<CartItem[]>([])

  const setActiveTableToken = useCallback((nextToken: string) => {
    setTableToken((prev) => {
      if (prev === nextToken) return prev
      setItems(loadTableCart(nextToken))
      return nextToken
    })
  }, [])

  useEffect(() => {
    if (!tableToken) return
    setStoredJson(cartStorageKey(tableToken), items)
  }, [tableToken, items])

  const addItem = useCallback((menuItem: MenuItem, options: AddCartOptions = {}) => {
    if (!menuItem.is_available) return
    const variant = options.variant
    if (variant && !variant.is_available) return

    const cheeseUpgrade = Boolean(options.cheeseUpgrade && menuItem.allow_cheese_upgrade)
    const maxPcs = menuItem.cheese_upgrade_max_pcs || 16
    const cheeseUpgradeQty = cheeseUpgrade
      ? menuItem.cheese_upgrade_per_pcs
        ? Math.min(maxPcs, Math.max(1, options.cheeseUpgradeQty || 1))
        : 1
      : 0
    const addQty = Math.min(99, Math.max(1, options.qty || 1))
    const note = (options.note ?? '').trim().slice(0, MAX_NOTE_LENGTH)
    const lineKey = buildCartLineKey(menuItem.id, variant?.id, cheeseUpgrade, cheeseUpgradeQty)
    const unitPrice = computeCartUnitPrice(menuItem, variant, cheeseUpgrade, cheeseUpgradeQty)

    setItems((prev) => {
      const existing = prev.find((item) => item.lineKey === lineKey)
      if (existing) {
        return prev.map((item) =>
          item.lineKey === lineKey
            ? {
                ...item,
                qty: Math.min(99, item.qty + addQty),
                note: note || item.note,
              }
            : item,
        )
      }
      return [
        ...prev,
        {
          lineKey,
          menuItem,
          variant,
          cheeseUpgrade,
          cheeseUpgradeQty,
          unitPrice,
          qty: addQty,
          note,
        },
      ]
    })
  }, [])

  const updateQty = useCallback((lineKey: string, qty: number) => {
    setItems((prev) => {
      if (qty <= 0) {
        return prev.filter((item) => item.lineKey !== lineKey)
      }
      return prev.map((item) =>
        item.lineKey === lineKey ? { ...item, qty: Math.min(99, qty) } : item,
      )
    })
  }, [])

  const updateNote = useCallback((lineKey: string, note: string) => {
    const clamped = note.slice(0, MAX_NOTE_LENGTH)
    setItems((prev) =>
      prev.map((item) =>
        item.lineKey === lineKey ? { ...item, note: clamped } : item,
      ),
    )
  }, [])

  const removeItem = useCallback((lineKey: string) => {
    setItems((prev) => prev.filter((item) => item.lineKey !== lineKey))
  }, [])

  const restoreItem = useCallback((entry: CartItem, index?: number) => {
    setItems((prev) => {
      const existing = prev.find((item) => item.lineKey === entry.lineKey)
      if (existing) {
        return prev.map((item) =>
          item.lineKey === entry.lineKey
            ? {
                ...item,
                qty: Math.min(99, item.qty + entry.qty),
                note: entry.note || item.note,
              }
            : item,
        )
      }
      const next = [...prev]
      const insertAt =
        typeof index === 'number' && index >= 0 ? Math.min(index, next.length) : next.length
      next.splice(insertAt, 0, entry)
      return next
    })
  }, [])

  const clearCart = useCallback(() => {
    setItems([])
  }, [])

  const getItemQty = useCallback(
    (menuItemId: number) =>
      items
        .filter((item) => item.menuItem.id === menuItemId)
        .reduce((sum, item) => sum + item.qty, 0),
    [items],
  )

  const getSimpleLineKey = useCallback(
    (menuItemId: number) => buildCartLineKey(menuItemId, undefined, false, 0),
    [],
  )

  const totalItems = useMemo(
    () => items.reduce((sum, item) => sum + item.qty, 0),
    [items],
  )

  const totalPrice = useMemo(
    () => items.reduce((sum, item) => sum + item.unitPrice * item.qty, 0),
    [items],
  )

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      totalItems,
      totalPrice,
      setActiveTableToken,
      addItem,
      updateQty,
      updateNote,
      removeItem,
      restoreItem,
      clearCart,
      getItemQty,
      getSimpleLineKey,
    }),
    [
      items,
      totalItems,
      totalPrice,
      setActiveTableToken,
      addItem,
      updateQty,
      updateNote,
      removeItem,
      restoreItem,
      clearCart,
      getItemQty,
      getSimpleLineKey,
    ],
  )

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext)
  if (!ctx) {
    throw new Error('useCart harus digunakan di dalam CartProvider')
  }
  return ctx
}
