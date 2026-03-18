import type { Metadata, Viewport } from 'next'
import './globals.css'
import { Providers } from '@/providers/Providers'
import { ToastContainer } from 'react-toastify'
import 'react-toastify/dist/ReactToastify.css'

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#E6007A',
}

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'),
  title: 'Blitz on Polkadot',
  description:
    'Blitz is a box trading mini-app on the Polkadot EVM Testnet with wallet login, deposit, withdraw, and live market gameplay.',
  keywords: ['blitz', 'polkadot', 'box trading', 'reown', 'wagmi', 'viem', 'web3', 'westend'],
  authors: [{ name: 'Blitz' }],
  openGraph: {
    title: 'Blitz on Polkadot',
    description:
      'Blitz box trading mini-app on Polkadot EVM Testnet.',
    type: 'website',
    locale: 'en_US',
    images: [
      {
        url: '/icon.png',
        width: 512,
        height: 512,
        alt: 'Blitz on Polkadot',
      },
    ],
  },
  twitter: {
    card: 'summary',
    title: 'Blitz on Polkadot',
    description:
      'Blitz box trading mini-app on Polkadot EVM Testnet.',
    images: ['/icon.png'],
  },
  robots: {
    index: true,
    follow: true,
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="antialiased" suppressHydrationWarning>
        <Providers>
          {children}
          <ToastContainer
            position="top-right"
            autoClose={3000}
            hideProgressBar={false}
            newestOnTop
            closeOnClick
            rtl={false}
            pauseOnFocusLoss={false}
            draggable
            pauseOnHover
            theme="dark"
            toastClassName="bg-zinc-900 border-2 border-main rounded-md text-white shadow-brutal-sm font-medium"
          />
        </Providers>
      </body>
    </html>
  )
}
