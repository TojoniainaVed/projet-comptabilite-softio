import { useState, type ReactNode } from 'react'
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query'
import { createQueryClient } from '@/app/queryClient'
import { ToastProvider } from '@/components/feedback/Toast'
import { AuthProvider } from '@/features/auth/AuthProvider'
import { ThemeProvider } from '@/features/appearance/ThemeProvider'

export function Providers({ children, client }: { children: ReactNode; client?: QueryClient }) {
  const [queryClient] = useState(() => client ?? createQueryClient())

  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <AuthProvider>
          <ThemeProvider>{children}</ThemeProvider>
        </AuthProvider>
      </ToastProvider>
    </QueryClientProvider>
  )
}
