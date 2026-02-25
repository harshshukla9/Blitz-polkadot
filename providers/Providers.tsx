'use client'

import { Providers as AppProviders } from '@/components/providers'

export function Providers({ children }: { children: React.ReactNode }) {
  return <AppProviders>{children}</AppProviders>
}
