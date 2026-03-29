import type { Metadata, Viewport } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Veltro — Every goal, alive.',
  description: '3D cinematic goal replays for the 2026 FIFA World Cup.',
  manifest: '/manifest.json',
}

export const viewport: Viewport = {
  themeColor: '#7B2FFF',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
