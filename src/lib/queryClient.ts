import { QueryClient } from '@tanstack/react-query'

/** PRD Section 10: Polling setiap 3 detik untuk dashboard kasir & status order */
export const POLL_INTERVAL_MS = 3000

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 10_000,
      refetchOnWindowFocus: false,
    },
  },
})
