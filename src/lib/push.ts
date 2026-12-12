import {
  getVapidPublicKey,
  subscribeCustomerOrderPush,
  subscribeStaffPush,
  unsubscribeStaffPush,
} from './api'

export function isPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  )
}

export function getNotificationPermission(): NotificationPermission | 'unsupported' {
  if (!isPushSupported()) return 'unsupported'
  return Notification.permission
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const rawData = window.atob(base64)
  const buffer = new ArrayBuffer(rawData.length)
  const outputArray = new Uint8Array(buffer)
  for (let i = 0; i < rawData.length; i++) {
    outputArray[i] = rawData.charCodeAt(i)
  }
  return outputArray
}

export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return null
  }
  try {
    return await navigator.serviceWorker.register('/sw.js', { scope: '/' })
  } catch {
    return null
  }
}

async function getOrCreateBrowserSubscription(): Promise<PushSubscription> {
  const reg = await registerServiceWorker()
  if (!reg) {
    throw new Error('Browser ini tidak mendukung notifikasi.')
  }
  const readyReg = await navigator.serviceWorker.ready
  const existing = await readyReg.pushManager.getSubscription()
  if (existing) return existing

  const publicKey = await getVapidPublicKey()
  if (!publicKey) {
    throw new Error('Layanan notifikasi belum aktif.')
  }

  return readyReg.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlBase64ToUint8Array(publicKey),
  })
}

function serializeSubscription(sub: PushSubscription) {
  const json = sub.toJSON()
  if (!sub.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
    throw new Error('Gagal mendaftarkan perangkat untuk notifikasi.')
  }
  return {
    endpoint: sub.endpoint,
    keys: {
      p256dh: json.keys.p256dh,
      auth: json.keys.auth,
    },
  }
}

export async function enableStaffNotifications(): Promise<void> {
  if (!isPushSupported()) {
    throw new Error('Browser ini tidak mendukung notifikasi. Buka lewat HTTPS atau aplikasi terinstal.')
  }

  const permission =
    Notification.permission === 'granted'
      ? 'granted'
      : await Notification.requestPermission()

  if (permission !== 'granted') {
    throw new Error('Izin notifikasi ditolak. Aktifkan di pengaturan browser.')
  }

  const sub = await getOrCreateBrowserSubscription()
  await subscribeStaffPush(serializeSubscription(sub))
}

export async function syncStaffNotificationsIfGranted(): Promise<boolean> {
  if (!isPushSupported() || Notification.permission !== 'granted') {
    return false
  }
  try {
    const sub = await getOrCreateBrowserSubscription()
    await subscribeStaffPush(serializeSubscription(sub))
    return true
  } catch {
    return false
  }
}

export async function disableStaffNotifications(): Promise<void> {
  if (!isPushSupported()) return
  const readyReg = await navigator.serviceWorker.ready
  const existing = await readyReg.pushManager.getSubscription()
  if (!existing) return

  try {
    await unsubscribeStaffPush(existing.endpoint)
  } finally {
    await existing.unsubscribe()
  }
}

export async function enableCustomerOrderNotifications(
  orderCode: string,
  tableToken?: string,
): Promise<void> {
  if (!isPushSupported()) {
    throw new Error(
      'Browser ini tidak mendukung notifikasi. Di iPhone, tambahkan halaman ke Layar Utama dulu.',
    )
  }

  const permission =
    Notification.permission === 'granted'
      ? 'granted'
      : await Notification.requestPermission()

  if (permission !== 'granted') {
    throw new Error('Izin notifikasi ditolak. Aktifkan di pengaturan browser.')
  }

  const sub = await getOrCreateBrowserSubscription()
  await subscribeCustomerOrderPush(orderCode, {
    ...serializeSubscription(sub),
    table_token: tableToken || undefined,
  })
}

export async function syncCustomerOrderNotificationsIfGranted(
  orderCode: string,
  tableToken?: string,
): Promise<boolean> {
  if (!isPushSupported() || Notification.permission !== 'granted' || !orderCode) {
    return false
  }
  try {
    const sub = await getOrCreateBrowserSubscription()
    await subscribeCustomerOrderPush(orderCode, {
      ...serializeSubscription(sub),
      table_token: tableToken || undefined,
    })
    return true
  } catch {
    return false
  }
}

export function playNotificationChime(): void {
  if (typeof window === 'undefined') return
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!AudioCtx) return

  try {
    const ctx = new AudioCtx()
    const now = ctx.currentTime

    const notes = [880, 1174.66] // A5 -> D6 gentle cafe bell
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(freq, now + idx * 0.14)
      gain.gain.setValueAtTime(0.0001, now + idx * 0.14)
      gain.gain.exponentialRampToValueAtTime(0.12, now + idx * 0.14 + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.14 + 0.25)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(now + idx * 0.14)
      osc.stop(now + idx * 0.14 + 0.26)
    })

    window.setTimeout(() => {
      void ctx.close()
    }, 800)
  } catch {
    // Autoplay audio may be blocked until first user interaction
  }
}
