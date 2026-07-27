'use client'

import * as React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Toaster } from 'sonner'
import { AuthProvider } from '@/lib/auth/auth-provider'
import { OrgProvider } from '@/lib/org/org-provider'

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = React.useState(() => new QueryClient())

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <OrgProvider>
          {children}
          <Toaster theme="dark" position="top-right" richColors />
        </OrgProvider>
      </AuthProvider>
    </QueryClientProvider>
  )
}
