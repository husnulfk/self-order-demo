import { useQuery } from '@tanstack/react-query'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { getPublicStore, getPublicTables } from '../../lib/api'
import { buildTenantPath, getActiveTenantSlug, isQonitaTenant } from '../../lib/tenant'

type JsQRDecoder = typeof import('jsqr').default

const TABLE_TOKEN_RE = /^[A-Za-z0-9_-]{8,64}$/
const ROOT_TABLE_PATH_RE = /^\/t\/([A-Za-z0-9_-]{8,64})\/?$/
const TENANT_TABLE_PATH_RE = /^\/([a-z0-9][a-z0-9-]{1,62})\/t\/([A-Za-z0-9_-]{8,64})\/?$/i

function resolveQrTargetPath(raw: string): string | null {
  const value = raw.trim()
  if (!value) return null

  let pathname = value
  try {
    const parsed = new URL(value)
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      pathname = parsed.pathname
    }
  } catch {
    // Bukan URL penuh; lanjut cek path relatif atau token mentah
  }

  const tenantToken = pathname.match(TENANT_TABLE_PATH_RE)
  if (tenantToken) {
    return `/${tenantToken[1].toLowerCase()}/t/${tenantToken[2]}`
  }

  const rootToken = pathname.match(ROOT_TABLE_PATH_RE)
  if (rootToken) {
    return buildTenantPath(`/t/${rootToken[1]}`)
  }

  if (TABLE_TOKEN_RE.test(value)) {
    return buildTenantPath(`/t/${value}`)
  }

  return null
}

function getCameraErrorMessage(err: unknown): string {
  if (err instanceof DOMException) {
    if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
      return 'Izin kamera ditolak. Aktifkan izin kamera pada browser Anda lalu coba lagi.'
    }
    if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
      return 'Kamera tidak ditemukan pada perangkat ini.'
    }
    if (err.name === 'NotReadableError' || err.name === 'TrackStartError') {
      return 'Kamera sedang digunakan oleh aplikasi lain. Tutup aplikasi tersebut lalu coba lagi.'
    }
  }
  return 'Gagal membuka kamera. Pastikan perangkat mendukung kamera dan diakses melalui HTTPS.'
}

export function HomePage() {
  const navigate = useNavigate()
  const tenantSlug = getActiveTenantSlug()
  const isQonita = isQonitaTenant(tenantSlug)
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const scanTimerRef = useRef<number | null>(null)
  const jsQRRef = useRef<JsQRDecoder | null>(null)

  const [isCameraOpen, setIsCameraOpen] = useState(false)
  const [isStarting, setIsStarting] = useState(false)
  const [cameraError, setCameraError] = useState<string | null>(null)
  const [scanWarning, setScanWarning] = useState<string | null>(null)

  const { data: store } = useQuery({
    queryKey: ['public-store', tenantSlug],
    queryFn: getPublicStore,
    retry: false,
  })

  const { data: tables = [] } = useQuery({
    queryKey: ['public-tables', tenantSlug],
    queryFn: getPublicTables,
    retry: false,
  })

  const stopCamera = useCallback(() => {
    if (scanTimerRef.current !== null) {
      window.clearInterval(scanTimerRef.current)
      scanTimerRef.current = null
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null
    }
    setIsCameraOpen(false)
    setIsStarting(false)
  }, [])

  useEffect(() => {
    return () => {
      stopCamera()
    }
  }, [stopCamera])

  useEffect(() => {
    if (!isCameraOpen) return

    const video = videoRef.current
    const stream = streamRef.current
    if (!video || !stream) return

    video.srcObject = stream
    void video.play().catch(() => {
      // Autoplay dengan playsInline + muted biasanya langsung berjalan
    })

    scanTimerRef.current = window.setInterval(() => {
      const currentVideo = videoRef.current
      const canvas = canvasRef.current
      if (
        !currentVideo ||
        !canvas ||
        currentVideo.readyState !== HTMLMediaElement.HAVE_ENOUGH_DATA ||
        currentVideo.videoWidth === 0 ||
        currentVideo.videoHeight === 0
      ) {
        return
      }

      canvas.width = currentVideo.videoWidth
      canvas.height = currentVideo.videoHeight
      const ctx = canvas.getContext('2d', { willReadFrequently: true })
      if (!ctx) return

      ctx.drawImage(currentVideo, 0, 0, canvas.width, canvas.height)
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
      const decodeQR = jsQRRef.current
      if (!decodeQR) return
      const code = decodeQR(imageData.data, imageData.width, imageData.height, {
        inversionAttempts: 'dontInvert',
      })

      if (!code?.data) return

      const targetPath = resolveQrTargetPath(code.data)
      if (targetPath) {
        stopCamera()
        navigate(targetPath)
      } else {
        setScanWarning(
          'Kode QR tidak dikenali sebagai QR meja. Pindai kode QR yang tersedia di meja Anda.',
        )
      }
    }, 200)

    return () => {
      if (scanTimerRef.current !== null) {
        window.clearInterval(scanTimerRef.current)
        scanTimerRef.current = null
      }
    }
  }, [isCameraOpen, navigate, stopCamera])

  const handleOpenCamera = async () => {
    setCameraError(null)
    setScanWarning(null)

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        'Browser ini tidak mendukung akses kamera atau halaman belum dibuka melalui HTTPS.',
      )
      return
    }

    setIsStarting(true)
    try {
      const [stream, jsQRMod] = await Promise.all([
        navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        }),
        jsQRRef.current ? Promise.resolve({ default: jsQRRef.current }) : import('jsqr'),
      ])
      jsQRRef.current = jsQRMod.default
      streamRef.current = stream
      setIsCameraOpen(true)
    } catch (err) {
      setCameraError(getCameraErrorMessage(err))
    } finally {
      setIsStarting(false)
    }
  }

  if (isQonita) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-[#8B1A14] p-4 text-white">
        <section className="w-full max-w-sm rounded-2xl border border-[#F8C957]/35 bg-[#6E120D] p-7 text-center">
          <div className="mx-auto mb-4 flex h-24 w-24 items-center justify-center rounded-full bg-white/10 p-1.5 ring-2 ring-[#F8C957]/70">
            <img
              src="/qonita-logo.webp"
              alt="Logo Pabrik Dimsum Qonita Food Store"
              width={96}
              height={96}
              fetchPriority="high"
              decoding="async"
              className="h-full w-full rounded-full object-contain"
            />
          </div>

          <span className="qonita-brush-ribbon font-qonita-brush text-xl font-bold leading-none">
            Pabrik Dimsum
          </span>

          <h1 className="mt-3 text-2xl font-extrabold tracking-[-0.025em] text-white">
            Pesan dari Meja
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#FFF3CF]">
            Scan QR di meja untuk buka menu dan pesan tanpa antre.
          </p>

          {isCameraOpen && (
            <div className="mt-6 space-y-3">
              <div className="relative aspect-square w-full overflow-hidden rounded-2xl bg-black ring-2 ring-[#F8C957]/70">
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  autoPlay
                  className="h-full w-full object-cover"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 flex items-center justify-center p-8"
                >
                  <div className="h-full w-full rounded-xl border-2 border-[#F8C957] shadow-[0_0_0_9999px_rgba(36,18,14,0.45)]" />
                </div>
              </div>
              <canvas ref={canvasRef} className="hidden" />
              <p className="text-xs text-[#FFF3CF]">
                Arahkan kamera ke QR di meja.
              </p>
            </div>
          )}

          {scanWarning && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-[#F8C957]/50 bg-[#24120E]/65 px-3.5 py-2.5 text-xs font-semibold text-[#FFF3CF]"
            >
              {scanWarning}
            </div>
          )}

          {cameraError && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-[#F8C957]/50 bg-[#24120E]/65 px-3.5 py-3 text-sm font-medium text-[#FFF3CF]"
            >
              {cameraError}
            </div>
          )}

          <div className="mt-7">
            {isCameraOpen ? (
              <button
                type="button"
                onClick={stopCamera}
                className="inline-flex min-h-[48px] w-full items-center justify-center rounded-xl bg-white/15 px-5 text-sm font-bold text-white ring-1 ring-inset ring-white/30 transition-colors hover:bg-white/25 active:scale-[0.985]"
              >
                Tutup kamera
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  void handleOpenCamera()
                }}
                disabled={isStarting}
                className="inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-[#F8C957] px-5 text-sm font-extrabold text-[#24120E] transition-colors hover:bg-[#FFD670] active:scale-[0.985] disabled:bg-white/25 disabled:text-white/80"
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-4 w-4"
                >
                  <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
                  <circle cx="12" cy="13" r="3" />
                </svg>
                {isStarting ? 'Membuka kamera...' : 'Scan QR Meja'}
              </button>
            )}
          </div>

          <div className="mt-5 border-t border-white/15 pt-4 text-xs text-[#FFF3CF]">
            <p className="font-bold text-[#F8C957]">
              {store?.instagram || '@qonitafoodstore'}
            </p>
            <p className="mt-0.5 tabular-nums">
              WhatsApp {store?.whatsapp || '0895-3203-22726'}
            </p>
          </div>
        </section>
      </main>
    )
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] p-4">
      <section className="w-full max-w-sm overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="border-b border-[var(--border-subtle)] bg-[var(--brand-primary)] px-6 py-6 text-center text-[var(--brand-on-primary)]">
          <div
            aria-hidden="true"
            className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-white/12 text-white ring-1 ring-inset ring-white/20"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-6 w-6"
            >
              <rect x="3" y="3" width="7" height="7" rx="1.5" />
              <rect x="14" y="3" width="7" height="7" rx="1.5" />
              <rect x="3" y="14" width="7" height="7" rx="1.5" />
              <path d="M14 14h3v3h-3z" />
              <path d="M18 18h3v3h-3z" />
            </svg>
          </div>
          <p className="text-xs font-semibold text-white/75">
            {store?.name || 'Kopi Teduh'}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-[-0.025em] text-white">
            Pesan dari meja
          </h1>
        </div>

        <div className="p-6 text-center">
          <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
            Pilih nomor meja di bawah atau scan QR di meja untuk melihat menu dan bayar dengan QRIS.
          </p>

          {tables.length > 0 && (
            <div className="mt-5 grid grid-cols-3 gap-2">
              {tables.slice(0, 6).map((table) => (
                <button
                  key={table.id}
                  type="button"
                  onClick={() => navigate(buildTenantPath(`/t/${encodeURIComponent(table.token)}`))}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[var(--bg-subtle)] px-3 text-sm font-semibold tabular-nums text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--border-subtle)] transition-colors hover:bg-[var(--brand-primary)] hover:text-[var(--brand-on-primary)]"
                >
                  Meja {table.number}
                </button>
              ))}
            </div>
          )}

          {isCameraOpen && (
            <div className="mt-5 space-y-3">
              <div className="relative aspect-square w-full overflow-hidden rounded-2xl bg-black">
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  autoPlay
                  className="h-full w-full object-cover"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 flex items-center justify-center p-8"
                >
                  <div className="h-full w-full rounded-xl border-2 border-white/85 shadow-[0_0_0_9999px_rgba(32,26,22,0.4)]" />
                </div>
              </div>
              <canvas ref={canvasRef} className="hidden" />
              <p className="text-xs text-[var(--ink-secondary)]">
                Arahkan kamera ke kode QR yang ada di meja Anda.
              </p>
            </div>
          )}

          {scanWarning && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-[var(--status-danger-ink)]/25 bg-[var(--status-danger-bg)] px-3.5 py-2.5 text-xs font-medium text-[var(--status-danger-ink)]"
            >
              {scanWarning}
            </div>
          )}

          {cameraError && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-[var(--status-danger-ink)]/25 bg-[var(--status-danger-bg)] px-3.5 py-3 text-sm font-medium text-[var(--status-danger-ink)]"
            >
              {cameraError}
            </div>
          )}

          <div className="mt-6">
            {isCameraOpen ? (
              <button
                type="button"
                onClick={stopCamera}
                className="inline-flex min-h-[48px] w-full items-center justify-center rounded-xl bg-[var(--bg-subtle)] px-5 text-sm font-semibold text-[var(--ink-primary)] ring-1 ring-inset ring-[var(--border-subtle)] transition-colors hover:bg-[var(--bg-subtle-hover)] active:scale-[0.985]"
              >
                Tutup kamera
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  void handleOpenCamera()
                }}
                disabled={isStarting}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--brand-primary)] px-5 text-sm font-semibold text-[var(--brand-on-primary)] transition-colors hover:bg-[var(--brand-primary-hover)] active:scale-[0.985] disabled:bg-[var(--bg-subtle)] disabled:text-[var(--ink-secondary)]"
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-4 w-4"
                >
                  <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
                  <circle cx="12" cy="13" r="3" />
                </svg>
                {isStarting ? 'Membuka kamera...' : 'Scan QR Meja'}
              </button>
            )}
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-[var(--border-subtle)] pt-3.5 text-xs text-[var(--ink-secondary)]">
            <span>Atau buka tampilan kasir</span>
            <Link
              to={buildTenantPath('/admin/login')}
              className="font-semibold text-[var(--brand-accent-ink)] hover:underline"
            >
              Masuk kasir
            </Link>
          </div>
        </div>
      </section>
    </main>
  )
}
