'use client'

import { FrameProvider } from '@/components/farcaster-provider'
import { Providers as PrivyProviders } from '@/components/providers/PrivyProvider'

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <PrivyProviders>
      <FrameProvider>{children}</FrameProvider>
    </PrivyProviders>
  )
}
