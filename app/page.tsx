import App from '@/components/pages/app'
import { APP_URL } from '@/lib/constants'
import type { Metadata } from 'next'

const frame = {
  version: 'next',
  imageUrl: `${APP_URL}/images/feed.png`,
  button: {
    title: 'Play Blitz',
    action: {
      type: 'launch_frame',
      name: 'Blitz',
      url: APP_URL,
      splashImageUrl: `${APP_URL}/images/splash.png`,
      splashBackgroundColor: '#f7f7f7',
    },
  },
}

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: 'Blitz',
    openGraph: {
      title: 'Blitz',
      description: 'Box trading mini-app on Base',
    },
    other: {
      'fc:frame': JSON.stringify(frame),
      'base:app_id': '6999dcaa26c8104af5f084fc',
    },
  }
}

export default function Home() {
  return <App />
}
