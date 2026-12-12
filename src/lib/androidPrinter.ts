export interface AndroidPrinterBridge {
  /**
   * Prints Base64-encoded ESC/POS bytes silently through the Android native wrapper
   * (Bluetooth Classic SPP / BLE / USB OTG / LAN).
   * May return a boolean, a JSON status string (`{"ok":true}` / `{"ok":false,"error":"..."}`),
   * void, or a Promise resolving to any of those.
   */
  printBase64(base64EscPos: string): boolean | string | Promise<boolean | string | void> | void;
  /** Optional: reports whether a target thermal printer is currently connected/paired. */
  isConnected?: () => boolean;
  /** Optional: returns the currently selected printer display name (e.g. "RP58-BT"). */
  getPrinterName?: () => string;
  /** Optional: opens the native Android Bluetooth/USB printer selection dialog. */
  selectPrinter?: () => void;
}

declare global {
  interface Window {
    AndroidPrinter?: AndroidPrinterBridge;
  }
}

export interface AndroidPrinterStatus {
  available: boolean;
  connected: boolean | null;
  printerName: string | null;
  canSelectPrinter: boolean;
}

type BridgeHost = {
  AndroidPrinter?: AndroidPrinterBridge;
};

function getBridge(host: BridgeHost = globalThis as BridgeHost): AndroidPrinterBridge | null {
  const candidate = host?.AndroidPrinter;
  if (!candidate || typeof candidate.printBase64 !== "function") {
    return null;
  }
  return candidate;
}

export function isAndroidPrinterAvailable(host: BridgeHost = globalThis as BridgeHost): boolean {
  return getBridge(host) !== null;
}

export function getAndroidPrinterStatus(host: BridgeHost = globalThis as BridgeHost): AndroidPrinterStatus {
  const bridge = getBridge(host);
  if (!bridge) {
    return {
      available: false,
      connected: null,
      printerName: null,
      canSelectPrinter: false
    };
  }

  let connected: boolean | null = null;
  if (typeof bridge.isConnected === "function") {
    try {
      connected = Boolean(bridge.isConnected());
    } catch {
      connected = null;
    }
  }

  let printerName: string | null = null;
  if (typeof bridge.getPrinterName === "function") {
    try {
      const name = String(bridge.getPrinterName() ?? "").trim();
      printerName = name || null;
    } catch {
      printerName = null;
    }
  }

  return {
    available: true,
    connected,
    printerName,
    canSelectPrinter: typeof bridge.selectPrinter === "function"
  };
}

export function openAndroidPrinterPicker(host: BridgeHost = globalThis as BridgeHost): boolean {
  const bridge = getBridge(host);
  if (!bridge || typeof bridge.selectPrinter !== "function") {
    return false;
  }
  bridge.selectPrinter();
  return true;
}

// Tiap versi wrapper Android WebView bisa mengembalikan format hasil berbeda (boolean, JSON string, atau void),
// sehingga semuanya dinormalisasi di sini agar penanganan error tetap konsisten.
export async function sendToAndroidPrinter(base64EscPos: string, host: BridgeHost = globalThis as BridgeHost): Promise<void> {
  const bridge = getBridge(host);
  if (!bridge) {
    throw new Error(
      "Printer Android tidak terdeteksi. Buka lewat aplikasi kasir Android atau pilih Cetak Browser."
    );
  }

  if (!base64EscPos.trim()) {
    throw new Error("Data struk kosong.");
  }

  const rawResult = await bridge.printBase64(base64EscPos);

  if (rawResult === false) {
    throw new Error("Gagal mencetak struk. Cek daya dan koneksi printer.");
  }

  if (typeof rawResult === "string") {
    const trimmed = rawResult.trim();
    if (!trimmed) return;
    try {
      const parsed = JSON.parse(trimmed) as { ok?: boolean; error?: string; message?: string };
      if (parsed && parsed.ok === false) {
        throw new Error(parsed.error || parsed.message || "Printer menolak permintaan cetak.");
      }
      return;
    } catch (err) {
      if (err instanceof Error && !(err instanceof SyntaxError)) {
        throw err;
      }
      if (/^(error|fail)/i.test(trimmed)) {
        throw new Error(trimmed);
      }
    }
  }
}
