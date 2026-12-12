import { useQuery } from '@tanstack/react-query'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { getPublicStore, getPublicTables } from '../../lib/api'

type JsQRDecoder = typeof import('jsqr').default

const TABLE_TOKEN_RE = /^[A-Za-z0-9_-]{6,64}$/
const ROOT_TABLE_PATH_RE = /^\/t\/([A-Za-z0-9_-]{6,64})\/?$/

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
    // Relative path or raw token
  }

  const rootToken = pathname.match(ROOT_TABLE_PATH_RE)
  if (rootToken) return `/t/${rootToken[1]}`
  if (TABLE_TOKEN_RE.test(value)) return `/t/${value}`
  return null
}

function getCameraErrorMessage(err: unknown): string {
  if (err instanceof DOMException) {
    if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
      return 'Izin kamera ditolak. Aktifkan izin kamera pada browser lalu coba lagi.'
    }
    if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
      return 'Kamera tidak ditemukan pada perangkat ini.'
    }
  }
  return 'Kamera tidak dapat dibuka. Pilih nomor meja langsung di bawah untuk mencoba demo.'
}

export function HomePage() {
  const navigate = useNavigate()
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
    queryKey: ['public-store'],
    queryFn: getPublicStore,
  })

  const { data: tables = [] } = useQuery({
    queryKey: ['public-tables'],
    queryFn: getPublicTables,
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

  useEffect(() => () => stopCamera(), [stopCamera])

  useEffect(() => {
    if (!isCameraOpen) return
    const video = videoRef.current
    const stream = streamRef.current
    if (!video || !stream) return

    video.srcObject = stream
    void video.play().catch(() => {})

    scanTimerRef.current = window.setInterval(() => {
      const currentVideo = videoRef.current
      const canvas = canvasRef.current
      if (
        !currentVideo ||
        !canvas ||
        currentVideo.readyState !== HTMLMediaElement.HAVE_ENOUGH_DATA ||
        currentVideo.videoWidth === 0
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
        setScanWarning('Kode QR tidak dikenali sebagai meja Kopi Teduh.')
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
      setCameraError('Browser tidak mendukung kamera di halaman ini. Pilih meja langsung di bawah.')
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

  return (
    <div className="min-h-screen bg-[#F7F8F5] text-[#18221D]">
      <header className="border-b border-[#18221D]/10 bg-[#F7F8F5]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#1E4D3B] font-display text-base font-extrabold text-white">
              KT
            </span>
            <div>
              <p className="font-display text-base font-bold leading-none text-[#18221D]">
                {store?.name || 'Kopi Teduh'}
              </p>
              <p className="mt-0.5 text-xs text-[#526058]">
                {store?.tagline || 'Kedai Kopi & Roti Harian'}
              </p>
            </div>
          </div>

          <Link
            to="/admin/login"
            className="inline-flex min-h-[40px] items-center rounded-full border border-[#18221D]/15 bg-white px-4 text-xs font-semibold text-[#18221D] transition-colors hover:border-[#1E4D3B] hover:text-[#1E4D3B]"
          >
            Dashboard Kasir
          </Link>
        </div>
      </header>

      <main className="mx-auto grid max-w-5xl gap-10 px-5 py-8 lg:grid-cols-12 lg:items-center lg:py-14">
        <section className="space-y-6 lg:col-span-6">
          <div className="space-y-3">
            <span className="inline-flex items-center rounded-full bg-[#1E4D3B]/10 px-3 py-1 text-xs font-semibold text-[#1E4D3B]">
              Demo interaktif tanpa backend
            </span>
            <h1 className="font-display text-4xl font-extrabold leading-[1.08] tracking-[-0.03em] text-[#18221D] sm:text-5xl">
              Pesan kopi dan roti hangat langsung dari meja Anda
            </h1>
            <p className="max-w-md text-[15px] leading-relaxed text-[#526058]">
              Pilih nomor meja di bawah untuk mencoba alur pelanggan mulai dari memilih menu,
              kustomisasi minuman, pembayaran QRIS simulasi, hingga pantau pesanan bersama
              dashboard kasir.
            </p>
          </div>

          <div className="rounded-3xl border border-[#18221D]/10 bg-white p-5">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="font-display text-base font-bold text-[#18221D]">
                Pilih meja untuk mulai
              </h2>
              <span className="text-xs text-[#526058]">Buka menu langsung</span>
            </div>

            <div className="mt-3.5 grid grid-cols-3 gap-2.5">
              {tables.slice(0, 6).map((table, idx) => (
                <button
                  key={table.id}
                  type="button"
                  onClick={() => navigate(`/t/${encodeURIComponent(table.token)}`)}
                  className={`flex min-h-[54px] flex-col items-start justify-center rounded-2xl px-3.5 py-2.5 text-left transition-colors ${
                    idx === 0
                      ? 'bg-[#1E4D3B] text-white hover:bg-[#15392B]'
                      : 'border border-[#18221D]/10 bg-[#F7F8F5] text-[#18221D] hover:border-[#1E4D3B]/40 hover:bg-white'
                  }`}
                >
                  <span className="text-xs opacity-75">Meja</span>
                  <span className="font-display text-lg font-bold leading-tight tabular-nums">
                    {table.number}
                  </span>
                </button>
              ))}
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2.5 border-t border-[#18221D]/8 pt-4">
              {isCameraOpen ? (
                <button
                  type="button"
                  onClick={stopCamera}
                  className="inline-flex min-h-[42px] flex-1 items-center justify-center rounded-full border border-[#18221D]/15 bg-[#F7F8F5] px-4 text-xs font-semibold text-[#18221D]"
                >
                  Tutup kamera
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleOpenCamera()}
                  disabled={isStarting}
                  className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-full border border-[#18221D]/15 bg-white px-4 text-xs font-semibold text-[#18221D] transition-colors hover:bg-[#F7F8F5] disabled:opacity-50"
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
                  {isStarting ? 'Membuka kamera...' : 'Pindai QR meja'}
                </button>
              )}

              <Link
                to="/admin/login"
                className="inline-flex min-h-[42px] flex-1 items-center justify-center rounded-full bg-[#F7EEDF] px-4 text-xs font-semibold text-[#8A5112] transition-colors hover:bg-[#EFE0C4]"
              >
                Coba tampilan kasir
              </Link>
            </div>

            {isCameraOpen && (
              <div className="mt-4 space-y-2">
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
                    <div className="h-full w-full rounded-2xl border-2 border-white/85 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
                  </div>
                </div>
                <canvas ref={canvasRef} className="hidden" />
                <p className="text-center text-xs text-[#526058]">
                  Arahkan kamera ke kode QR meja Kopi Teduh.
                </p>
              </div>
            )}

            {scanWarning && (
              <p
                role="alert"
                className="mt-3 rounded-xl bg-[#FEF0EE] px-3 py-2 text-xs font-medium text-[#B42318]"
              >
                {scanWarning}
              </p>
            )}

            {cameraError && (
              <p
                role="alert"
                className="mt-3 rounded-xl bg-[#FEF0EE] px-3 py-2 text-xs font-medium text-[#B42318]"
              >
                {cameraError}
              </p>
            )}
          </div>
        </section>

        <section aria-label="Suasana menu Kopi Teduh" className="lg:col-span-6">
          <div className="grid grid-cols-2 gap-3.5">
            <figure className="col-span-2 overflow-hidden rounded-[26px] bg-white ring-1 ring-[#18221D]/8">
              <div className="grid grid-cols-12 items-center">
                <div className="col-span-7 aspect-[4/3] overflow-hidden sm:aspect-square">
                  <img
                    src="/menu/kopi-susu-teduh.jpg"
                    alt="Es Kopi Susu Teduh"
                    className="h-full w-full object-cover"
                  />
                </div>
                <figcaption className="col-span-5 flex h-full flex-col justify-between bg-[#1E4D3B] p-4 text-white sm:p-5">
                  <div>
                    <span className="inline-block rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-medium text-[#F7EEDF]">
                      Menu unggulan
                    </span>
                    <p className="mt-2.5 font-display text-lg font-bold leading-snug sm:text-xl">
                      Es Kopi Susu Teduh
                    </p>
                    <p className="mt-1.5 text-xs leading-relaxed text-white/80">
                      Gula aren organik, double espresso house blend, dan susu segar.
                    </p>
                  </div>
                  <p className="mt-4 font-display text-sm font-bold tabular-nums text-[#F7EEDF]">
                    Rp24.000
                  </p>
                </figcaption>
              </div>
            </figure>

            <figure className="overflow-hidden rounded-[22px] bg-white ring-1 ring-[#18221D]/8">
              <img
                src="/menu/uji-matcha-latte.jpg"
                alt="Uji Matcha Latte"
                className="aspect-square w-full object-cover"
              />
              <figcaption className="flex items-center justify-between px-3.5 py-2.5 text-xs">
                <span className="font-semibold text-[#18221D]">Uji Matcha Latte</span>
                <span className="tabular-nums text-[#526058]">Rp30.000</span>
              </figcaption>
            </figure>

            <figure className="overflow-hidden rounded-[22px] bg-white ring-1 ring-[#18221D]/8">
              <img
                src="/menu/butter-croissant.jpg"
                alt="Butter Croissant"
                className="aspect-square w-full object-cover"
              />
              <figcaption className="flex items-center justify-between px-3.5 py-2.5 text-xs">
                <span className="font-semibold text-[#18221D]">Butter Croissant</span>
                <span className="tabular-nums text-[#526058]">Rp24.000</span>
              </figcaption>
            </figure>
          </div>
        </section>
      </main>
    </div>
  )
}
