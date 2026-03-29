// app/layout.tsx
import type { Metadata, Viewport } from 'next'
import { SceneProvider } from '@/components/providers/SceneProvider'
import { AudioProvider } from '@/components/providers/AudioProvider'
import './globals.css'

export const metadata: Metadata = {
  title: 'Veltro — Every goal, alive.',
  description: 'Cinematic 3D goal replays for the 2026 FIFA World Cup.',
  manifest: '/manifest.json',
  openGraph: {
    title: 'Veltro',
    description: 'Every goal, alive.',
    url: 'https://veltroapp.vercel.app',
    siteName: 'Veltro',
    type: 'website',
  },
}

export const viewport: Viewport = {
  themeColor: '#7B2FFF',
  width: 'device-width',
  initialScale: 1,
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body style={{ margin: 0, background: '#000', overflow: 'hidden' }}>
        <AudioProvider>
          <SceneProvider>
            {children}
          </SceneProvider>
        </AudioProvider>
      </body>
    </html>
  )
}
