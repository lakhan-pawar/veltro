'use client'

import dynamic from 'next/dynamic'

// Dynamic import with ssr:false is REQUIRED for Three.js in Next.js 15.
// Without this, Next.js tries to server-render Three.js and fails silently.
const VeltroApp = dynamic(() => import('@/components/VeltroApp'), {
  ssr: false,
  loading: () => (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#000',
        color: '#7B2FFF',
        fontSize: '18px',
        fontWeight: 600,
      }}
    >
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      <div
        style={{
          width: '40px',
          height: '40px',
          border: '3px solid #7B2FFF33',
          borderTopColor: '#7B2FFF',
          borderRadius: '50%',
          animation: 'spin 0.8s linear infinite',
          marginRight: '12px',
        }}
      />
      VLTRO
    </div>
  ),
})

export default function Home() {
  return <VeltroApp />
}
