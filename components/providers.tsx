'use client'

import { FrameProvider } from '@/components/farcaster-provider'
import { Providers as AppKitProviders } from '@/components/providers/AppKitProvider'

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <AppKitProviders>
      <FrameProvider>{children}</FrameProvider>
    </AppKitProviders>
  )
}
