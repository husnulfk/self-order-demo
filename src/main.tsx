import { QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import './index.css'
import { AuthProvider } from './lib/authContext.tsx'
import { CartProvider } from './lib/cartContext.tsx'
import { queryClient } from './lib/queryClient.ts'

// Defer service worker registration until after initial page load so it never
// competes with critical render path, LCP, or main-thread hydration on mobile.
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  window.addEventListener(
    'load',
    () => {
      void import('./lib/push.ts').then(({ registerServiceWorker }) =>
        registerServiceWorker(),
      )
    },
    { once: true },
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <CartProvider>
          <App />
        </CartProvider>
      </AuthProvider>
    </QueryClientProvider>
  </StrictMode>,
)
