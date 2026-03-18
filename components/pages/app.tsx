'use client'

import { useEffect, useRef } from 'react'
import { GamePage } from '@/components/GamePage'
import { useFrame } from '@/components/farcaster-provider'
import { SafeAreaContainer } from '@/components/safe-area-container'

const ADD_MINI_APP_SESSION_KEY = 'tradeblitz_native_add_miniapp_shown'

export default function Home() {
  const { context, isLoading, actions } = useFrame()
  const hasTriggeredAddMiniApp = useRef(false)

  useEffect(() => {
    if (isLoading || !actions?.addMiniApp || hasTriggeredAddMiniApp.current) return
    try {
      if (sessionStorage.getItem(ADD_MINI_APP_SESSION_KEY) === '1') return
      hasTriggeredAddMiniApp.current = true
      sessionStorage.setItem(ADD_MINI_APP_SESSION_KEY, '1')
      actions.addMiniApp().catch(() => {
        // User cancelled or not in Farcaster client — ignore
      })
    } catch {
      // sessionStorage or addMiniApp not available
    }
  }, [isLoading, actions])

  if (isLoading) {
    return (
      <SafeAreaContainer insets={context?.client.safeAreaInsets}>
        <div className="h-screen flex items-center justify-center bg-[#ffffff]">
          <div className="neo-btn bg-[#E6007A] text-white font-extrabold text-sm px-6 py-3 animate-pulse">
            LOADING...
          </div>
        </div>
      </SafeAreaContainer>
    )
  }

  return (
    <SafeAreaContainer insets={context?.client.safeAreaInsets}>
      <GamePage />
    </SafeAreaContainer>
  )
}
