'use client'

import { useRef, useState, useCallback, Suspense } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { OrbitControls, AdaptiveDpr, PerformanceMonitor } from '@react-three/drei'
import * as THREE from 'three'

// ─── Types ────────────────────────────────────────────────────────────────────

type SceneMode = 'idle' | 'live' | 'playing' | 'sharing'

interface GoalEvent {
  id: string
  playerName: string
  minute: number
  team: 'home' | 'away'
  xG: number
  score: string
}

// ─── Mock data for immediate visual feedback ──────────────────────────────────

const MOCK_GOALS: GoalEvent[] = [
  { id: '1', playerName: 'Mbappé',   minute: 23, team: 'home', xG: 0.72, score: '1-0' },
  { id: '2', playerName: 'Salah',    minute: 61, team: 'away', xG: 0.31, score: '1-1' },
  { id: '3', playerName: 'Haaland',  minute: 88, team: 'home', xG: 0.04, score: '2-1' },
]

// ─── 3D Scene components ──────────────────────────────────────────────────────

function Pitch() {
  return (
    <group position={[0, 0, 0]}>
      {/* Main pitch surface */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[68, 40]} />
        <meshStandardMaterial color="#1a4d2e" />
      </mesh>

      {/* Center circle */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
        <ringGeometry args={[4.5, 4.7, 64]} />
        <meshBasicMaterial color="#ffffff" />
      </mesh>

      {/* Halfway line */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
        <planeGeometry args={[0.2, 40]} />
        <meshBasicMaterial color="#ffffff" />
      </mesh>

      {/* Center spot */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <circleGeometry args={[0.15, 32]} />
        <meshBasicMaterial color="#ffffff" />
      </mesh>

      {/* Left penalty area */}
      <lineSegments position={[-34 + 8.25, 0.02, 0]}>
        <edgesGeometry args={[new THREE.BoxGeometry(16.5, 0, 20.16)]} />
        <lineBasicMaterial color="#ffffff" />
      </lineSegments>

      {/* Right penalty area */}
      <lineSegments position={[34 - 8.25, 0.02, 0]}>
        <edgesGeometry args={[new THREE.BoxGeometry(16.5, 0, 20.16)]} />
        <lineBasicMaterial color="#ffffff" />
      </lineSegments>
    </group>
  )
}

function GoalPosts() {
  const postMat = <meshStandardMaterial color="#ffffff" metalness={0.8} roughness={0.2} />
  
  return (
    <>
      {/* Left goal */}
      <mesh position={[-34, 1.22, -3.66]}>
        <cylinderGeometry args={[0.06, 0.06, 2.44]} />
        {postMat}
      </mesh>
      <mesh position={[-34, 1.22, 3.66]}>
        <cylinderGeometry args={[0.06, 0.06, 2.44]} />
        {postMat}
      </mesh>
      <mesh position={[-34, 2.44, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.06, 0.06, 7.32]} />
        {postMat}
      </mesh>

      {/* Right goal */}
      <mesh position={[34, 1.22, -3.66]}>
        <cylinderGeometry args={[0.06, 0.06, 2.44]} />
        {postMat}
      </mesh>
      <mesh position={[34, 1.22, 3.66]}>
        <cylinderGeometry args={[0.06, 0.06, 2.44]} />
        {postMat}
      </mesh>
      <mesh position={[34, 2.44, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.06, 0.06, 7.32]} />
        {postMat}
      </mesh>
    </>
  )
}

// Player Vibe-Ghost silhouette
function Player({
  position,
  color,
}: {
  position: [number, number, number]
  color: string
}) {
  const meshRef = useRef<THREE.Mesh>(null)

  useFrame((_, delta) => {
    if (meshRef.current) {
      meshRef.current.rotation.y += delta * 0.3
    }
  })

  return (
    <mesh ref={meshRef} position={position} castShadow>
      <capsuleGeometry args={[0.3, 1.2, 8, 16]} />
      <meshStandardMaterial
        color={color}
        emissive={color}
        emissiveIntensity={0.4}
        transparent
        opacity={0.7}
      />
    </mesh>
  )
}

// Ball with trailing glow dots
function Ball({ playing }: { playing: boolean }) {
  const ballRef = useRef<THREE.Mesh>(null)
  const t = useRef(0)

  useFrame((_, delta) => {
    if (!ballRef.current || !playing) return
    t.current += delta * 1.5
    const x = Math.sin(t.current) * 20
    const z = Math.cos(t.current * 0.7) * 10
    ballRef.current.position.set(x, 0.22, z)
  })

  return (
    <mesh ref={ballRef} position={[0, 0.22, 0]} castShadow>
      <sphereGeometry args={[0.22, 32, 32]} />
      <meshStandardMaterial color="#ffffff" metalness={0.3} roughness={0.4} />
    </mesh>
  )
}

// Energy Orb — central navigation element
function EnergyOrb({
  mode,
  onClick,
}: {
  mode: SceneMode
  onClick: () => void
}) {
  const meshRef = useRef<THREE.Mesh>(null)
  const t = useRef(0)

  const colors: Record<SceneMode, string> = {
    idle:    '#f0f0ff',
    live:    '#7B2FFF',
    playing: '#00FFD1',
    sharing: '#FF6B6B',
  }

  useFrame((_, delta) => {
    if (!meshRef.current) return
    t.current += delta
    const scale = 1 + Math.sin(t.current * 2) * 0.04
    meshRef.current.scale.setScalar(scale)
  })

  return (
    <mesh
      ref={meshRef}
      position={[0, 3, 0]}
      onClick={(e) => { e.stopPropagation(); onClick() }}
      onPointerEnter={() => { document.body.style.cursor = 'pointer' }}
      onPointerLeave={() => { document.body.style.cursor = 'default' }}
    >
      <sphereGeometry args={[0.8, 32, 32]} />
      <meshStandardMaterial
        color={colors[mode]}
        emissive={colors[mode]}
        emissiveIntensity={0.8}
        transparent
        opacity={0.9}
      />
    </mesh>
  )
}

// Default players layout on pitch
const HOME_POSITIONS: [number, number, number][] = [
  [-30,  0,    1.0],
  [-20, -8,    1.0],
  [-20,  8,    1.0],
  [-10, -12,   1.0],
  [-10,  12,   1.0],
]

const AWAY_POSITIONS: [number, number, number][] = [
  [ 30,  0,    1.0],
  [ 20, -8,    1.0],
  [ 20,  8,    1.0],
  [ 10, -12,   1.0],
  [ 10,  12,   1.0],
]

// ─── Main 3D Scene ─────────────────────────────────────────────────────────────

function Scene({
  mode,
  onOrbClick,
}: {
  mode: SceneMode
  onOrbClick: () => void
}) {
  return (
    <>
      <Pitch />
      <GoalPosts />
      
      {/* Home team — electric violet */}
      {HOME_POSITIONS.map((pos, i) => (
        <Player key={`home-${i}`} position={pos} color="#7B2FFF" />
      ))}
      
      {/* Away team — neon teal */}
      {AWAY_POSITIONS.map((pos, i) => (
        <Player key={`away-${i}`} position={pos} color="#00FFD1" />
      ))}
      
      <Ball playing={mode === 'playing'} />
      <EnergyOrb mode={mode} onClick={onOrbClick} />
      
      <ambientLight intensity={0.4} />
      <directionalLight position={[10, 20, 10]} intensity={1} castShadow />
      <hemisphereLight args={['#87ceeb', '#1a4d2e', 0.6]} />
    </>
  )
}

// ─── HUD Overlay Components ───────────────────────────────────────────────────

function ScoreBoard({ goals }: { goals: GoalEvent[] }) {
  const homeGoals = goals.filter(g => g.team === 'home').length
  const awayGoals = goals.filter(g => g.team === 'away').length

  return (
    <div
      style={{
        position: 'absolute',
        top: '20px',
        left: '50%',
        transform: 'translateX(-50%)',
        display: 'flex',
        alignItems: 'center',
        gap: '16px',
        background: 'rgba(0,0,0,0.8)',
        backdropFilter: 'blur(12px)',
        padding: '12px 24px',
        borderRadius: '12px',
        border: '1px solid rgba(255,255,255,0.1)',
        fontSize: '18px',
        fontWeight: 700,
        color: '#fff',
        zIndex: 100,
      }}
    >
      <span style={{ color: '#7B2FFF' }}>VIBE FC</span>
      <span style={{ fontSize: '24px' }}>{homeGoals} – {awayGoals}</span>
      <span style={{ color: '#00FFD1' }}>SHADOW FC</span>
    </div>
  )
}

function ModeLabel({ mode }: { mode: SceneMode }) {
  const labels: Record<SceneMode, string> = {
    idle:    'Tap the Orb',
    live:    'Live Match',
    playing: 'Replaying Goal',
    sharing: 'Preparing Share',
  }

  return (
    <div
      style={{
        position: 'absolute',
        top: '80px',
        left: '50%',
        transform: 'translateX(-50%)',
        fontSize: '13px',
        color: 'rgba(255,255,255,0.6)',
        fontWeight: 500,
        zIndex: 100,
      }}
    >
      {labels[mode]}
    </div>
  )
}

function GoalQueue({
  goals,
  onSelect,
}: {
  goals: GoalEvent[]
  onSelect: (g: GoalEvent) => void
}) {
  if (goals.length === 0) return null

  return (
    <div
      style={{
        position: 'absolute',
        bottom: '20px',
        left: '50%',
        transform: 'translateX(-50%)',
        display: 'flex',
        gap: '12px',
        maxWidth: '90vw',
        overflowX: 'auto',
        padding: '8px',
        zIndex: 100,
      }}
    >
      {goals.map((g) => (
        <button
          key={g.id}
          onClick={() => onSelect(g)}
          style={{
            background: 'rgba(0,0,0,0.8)',
            backdropFilter: 'blur(8px)',
            border: `1px solid ${g.team === 'home' ? '#7B2FFF' : '#00FFD1'}`,
            borderRadius: '10px',
            padding: '10px 16px',
            color: '#fff',
            fontSize: '13px',
            cursor: 'pointer',
            textAlign: 'left',
            flexShrink: 0,
            transition: 'transform 0.15s, border-color 0.15s',
          }}
          onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.transform = 'scale(1.04)' }}
          onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.transform = 'scale(1)' }}
        >
          <div style={{ fontWeight: 600 }}>{g.playerName}</div>
          <div style={{ fontSize: '11px', opacity: 0.7, marginTop: '2px' }}>
            {g.minute}' · xG {g.xG.toFixed(2)} · {g.score}
          </div>
        </button>
      ))}
    </div>
  )
}

function ActiveGoalBanner({ goal }: { goal: GoalEvent | null }) {
  if (!goal) return null

  return (
    <div
      style={{
        position: 'absolute',
        top: '120px',
        left: '50%',
        transform: 'translateX(-50%)',
        background: 'linear-gradient(135deg, #7B2FFF, #00FFD1)',
        padding: '14px 28px',
        borderRadius: '12px',
        fontSize: '15px',
        fontWeight: 700,
        color: '#fff',
        textAlign: 'center',
        animation: 'fadeIn 0.4s ease-out',
        zIndex: 100,
      }}
    >
      <style>{`@keyframes fadeIn { from { opacity:0; transform: translateX(-50%) translateY(-8px); } to { opacity:1; transform: translateX(-50%) translateY(0); } }`}</style>
      <div style={{ fontSize: '11px', opacity: 0.9, marginBottom: '4px' }}>GOAL REPLAY</div>
      <div>{goal.playerName}</div>
      <div style={{ fontSize: '12px', opacity: 0.85, marginTop: '4px' }}>
        {goal.minute}' · xG {goal.xG.toFixed(2)}
        {goal.xG < 0.1 ? ' · WORLDIE' : ''}
      </div>
    </div>
  )
}

function ActionBar({
  mode,
  onShare,
  onAura,
}: {
  mode: SceneMode
  onShare: () => void
  onAura: () => void
}) {
  const btnBase: React.CSSProperties = {
    borderRadius: '10px',
    padding: '12px 20px',
    fontSize: '13px',
    fontWeight: 600,
    cursor: 'pointer',
    transition: 'opacity 0.15s, transform 0.1s',
    border: 'none',
  }

  return (
    <div
      style={{
        position: 'absolute',
        bottom: '100px',
        right: '20px',
        display: 'flex',
        flexDirection: 'column',
        gap: '10px',
        zIndex: 100,
      }}
    >
      <button
        onClick={onShare}
        disabled={mode !== 'playing'}
        style={{
          ...btnBase,
          background: mode === 'playing' ? '#7B2FFF' : 'rgba(123,47,255,0.3)',
          color: '#fff',
          opacity: mode === 'playing' ? 1 : 0.5,
        }}
      >
        Share Replay
      </button>
      <button
        onClick={onAura}
        style={{
          ...btnBase,
          background: 'rgba(255,255,255,0.1)',
          color: '#fff',
          border: '1px solid rgba(255,255,255,0.2)',
        }}
      >
        Aura Skins
      </button>
    </div>
  )
}

function ShareModal({ onClose }: { onClose: () => void }) {
  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.85)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000,
      }}
    >
      <div
        onClick={e => e.stopPropagation()}
        style={{
          background: 'rgba(20,20,20,0.95)',
          border: '1px solid rgba(255,255,255,0.1)',
          borderRadius: '16px',
          padding: '24px',
          maxWidth: '400px',
          width: '90vw',
          animation: 'slideUp 0.3s ease-out',
        }}
      >
        <style>{`@keyframes slideUp { from { transform: translateY(40px); opacity:0; } to { transform: translateY(0); opacity:1; } }`}</style>
        <h3 style={{ fontSize: '18px', fontWeight: 700, marginBottom: '16px', color: '#fff' }}>
          Export Replay
        </h3>
        {[
          { label: 'WebM Video',  sub: 'Instant · Chrome & Android', color: '#7B2FFF' },
          { label: 'GIF',         sub: 'Universal · Works everywhere', color: '#00FFD1' },
          { label: 'MP4 HD',      sub: 'Premium · High quality',       color: '#FFB800' },
        ].map(opt => (
          <button
            key={opt.label}
            onClick={() => { alert(`${opt.label} export — connect recording pipeline to enable`) }}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              width: '100%',
              background: 'rgba(255,255,255,0.05)',
              border: `1px solid ${opt.color}33`,
              borderRadius: '10px',
              padding: '12px 16px',
              color: '#fff',
              fontSize: '14px',
              cursor: 'pointer',
              marginBottom: '8px',
              transition: 'background 0.15s',
            }}
            onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = `${opt.color}18` }}
            onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = 'rgba(255,255,255,0.05)' }}
          >
            <div>
              <div style={{ fontWeight: 600 }}>{opt.label}</div>
              <div style={{ fontSize: '11px', opacity: 0.6, marginTop: '2px' }}>{opt.sub}</div>
            </div>
          </button>
        ))}
        <button
          onClick={onClose}
          style={{
            width: '100%',
            marginTop: '12px',
            padding: '10px',
            background: 'rgba(255,255,255,0.05)',
            border: '1px solid rgba(255,255,255,0.1)',
            borderRadius: '8px',
            color: '#fff',
            fontSize: '13px',
            cursor: 'pointer',
          }}
        >
          Close
        </button>
      </div>
    </div>
  )
}

// ─── Root App Component ────────────────────────────────────────────────────────

export default function VeltroApp() {
  const [mode, setMode]             = useState<SceneMode>('idle')
  const [activeGoal, setActiveGoal] = useState<GoalEvent | null>(null)
  const [showShare, setShowShare]   = useState(false)
  const [goals]                     = useState(MOCK_GOALS)

  // Cycle mode on orb click
  const handleOrbClick = useCallback(() => {
    setMode(prev => {
      const cycle: SceneMode[] = ['idle', 'live', 'playing', 'idle']
      const i = cycle.indexOf(prev)
      return cycle[(i + 1) % cycle.length]
    })
  }, [])

  // Select a goal from the queue
  const handleGoalSelect = useCallback((g: GoalEvent) => {
    setActiveGoal(g)
    setMode('playing')
  }, [])

  return (
    <div style={{ position: 'fixed', inset: 0, background: '#000' }}>
      {/* ── 3D Canvas ── */}
      <Canvas
        shadows
        camera={{ position: [0, 25, 45], fov: 50 }}
        gl={{ antialias: true, alpha: false }}
      >
        <Suspense fallback={null}>
          <Scene mode={mode} onOrbClick={handleOrbClick} />
          <OrbitControls
            enablePan={false}
            minDistance={20}
            maxDistance={80}
            maxPolarAngle={Math.PI / 2.2}
          />
          <AdaptiveDpr pixelated />
        </Suspense>
      </Canvas>

      {/* ── HTML UI overlays ── */}
      <ScoreBoard goals={goals} />
      <ModeLabel mode={mode} />
      <ActiveGoalBanner goal={activeGoal} />
      <GoalQueue goals={goals} onSelect={handleGoalSelect} />
      <ActionBar
        mode={mode}
        onShare={() => setShowShare(true)}
        onAura={() => alert('Aura selector — full implementation in AuraSelector.tsx')}
      />

      {/* ── Share modal ── */}
      {showShare && <ShareModal onClose={() => setShowShare(false)} />}
    </div>
  )
}
