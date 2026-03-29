// app/page.tsx
"use client";

import { Suspense } from 'react'
import dynamic from 'next/dynamic'
import { useServiceWorker } from '@/hooks/useServiceWorker'
import { 
  OrbHUD, 
  GoalQueue, 
  MatchStatusRing, 
  SharePanel, 
  AuraSelector, 
  XPBadge, 
  AudioControl, 
  InstallPrompt,
  RoomPanel,
  PredictionLockUI,
  ErrorBoundary
} from '@/components/ui'

// Dynamic import keeps Three.js OUT of server bundle
const VeltroCanvas = dynamic(
  () => import('@/components/scene/VeltroCanvas').then((mod) => mod.VeltroCanvas),
  { ssr: false, loading: () => (
    <div className="w-screen h-screen bg-black flex items-center justify-center">
      <div className="flex flex-col items-center gap-6">
        <div className="w-16 h-16 border-2 border-[#7B2FFF] border-t-transparent rounded-full animate-spin" />
        <div className="text-[#7B2FFF] font-black tracking-[0.5em] text-xs">
          VLTRO
        </div>
      </div>
    </div>
  )}
)

export default function Home() {
  // Register service worker for PWA functionality
  useServiceWorker();

  return (
    <main className="w-screen h-screen bg-black overflow-hidden relative">
      <ErrorBoundary>
        <Suspense fallback={null}>
          <VeltroCanvas />
        </Suspense>
      </ErrorBoundary>

      <div className="fixed inset-0 pointer-events-none z-50">
        <OrbHUD />
        <GoalQueue />
        <MatchStatusRing />
        <XPBadge result={null} />
        <AudioControl />
      </div>

      <SharePanel />
      <AuraSelector />
      <InstallPrompt />
      <RoomPanel />
      <PredictionLockUI />
    </main>
  )
}
