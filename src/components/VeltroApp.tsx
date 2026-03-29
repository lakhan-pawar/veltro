'use client'

import { useRef, useState, useCallback, Suspense, useEffect } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Html, OrbitControls, AdaptiveDpr, PerformanceMonitor, Line } from '@react-three/drei'
import * as THREE from 'three'
import { PlayerInstances } from './scene/PlayerInstances'
import { PitchTextured } from './scene/PitchTextured'
import { CameraDirector } from './scene/CameraDirector'
import { recordCanvas, encodeGif, encodeMP4Premium, shareBlob, detectCapabilities } from '@/lib/recording'
import type { ShareMimeType } from '@/lib/types'
import { CrowdSoundEngine } from '@/lib/audio/crowd-engine'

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

interface PlayerData {
  id: number
  name: string
  number: number
  position: [number, number, number]
  team: 'home' | 'away'
}

// ─── Mock data ────────────────────────────────────────────────────────────────

const MOCK_GOALS: GoalEvent[] = [
  { id: '1', playerName: 'Mbappé',   minute: 23, team: 'home', xG: 0.72, score: '1-0' },
  { id: '2', playerName: 'Salah',    minute: 61, team: 'away', xG: 0.31, score: '1-1' },
  { id: '3', playerName: 'Haaland',  minute: 88, team: 'home', xG: 0.04, score: '2-1' },
]

const HOME_PLAYERS: PlayerData[] = [
  { id: 1,  name: 'Torres',  number: 1,  position: [-45, 0, 0],   team: 'home' },
  { id: 2,  name: 'García',  number: 4,  position: [-32, -10, 0], team: 'home' },
  { id: 3,  name: 'Costa',   number: 5,  position: [-32, 0, 0],   team: 'home' },
  { id: 4,  name: 'Silva',   number: 6,  position: [-32, 10, 0],  team: 'home' },
  { id: 5,  name: 'Mbappé',  number: 9,  position: [-15, -14, 0], team: 'home' },
  { id: 6,  name: 'Neymar',  number: 10, position: [-15, 0, 0],   team: 'home' },
  { id: 7,  name: 'Vini Jr', number: 11, position: [-15, 14, 0],  team: 'home' },
  { id: 8,  name: 'Modric',  number: 8,  position: [-25, -6, 0],  team: 'home' },
  { id: 9,  name: 'Kroos',   number: 14, position: [-25, 6, 0],   team: 'home' },
  { id: 10, name: 'Bellingham', number: 22, position: [-20, -10, 0], team: 'home' },
]

const AWAY_PLAYERS: PlayerData[] = [
  { id: 11, name: 'Alisson',  number: 1,  position: [45, 0, 0],   team: 'away' },
  { id: 12, name: 'Trent',    number: 66, position: [32, -10, 0], team: 'away' },
  { id: 13, name: 'Virgil',   number: 4,  position: [32, 0, 0],   team: 'away' },
  { id: 14, name: 'Konate',   number: 5,  position: [32, 10, 0],  team: 'away' },
  { id: 15, name: 'Robbo',    number: 26, position: [25, -14, 0], team: 'away' },
  { id: 16, name: 'Salah',    number: 11, position: [15, -14, 0], team: 'away' },
  { id: 17, name: 'Jota',     number: 20, position: [15, 0, 0],   team: 'away' },
  { id: 18, name: 'Diaz',     number: 23, position: [15, 14, 0],  team: 'away' },
  { id: 19, name: 'Gakpo',    number: 18, position: [22, -6, 0],  team: 'away' },
  { id: 20, name: 'Mac Allister', number: 10, position: [22, 6, 0], team: 'away' },
]

// ─── Pitch now uses texture atlas (single draw call) ─────────────────────────

// ─── Goal posts ───────────────────────────────────────────────────────────────

function GoalPost({ side }: { side: 'left' | 'right' }) {
  const x = side === 'left' ? -52.5 : 52.5
  const color = '#ffffff'

  return (
    <group position={[x, 0, 0]}>
      {/* Left post */}
      <mesh position={[0, 1.22, -3.66]}>
        <cylinderGeometry args={[0.06, 0.06, 2.44]} />
        <meshStandardMaterial color={color} metalness={0.8} roughness={0.2} />
      </mesh>

      {/* Right post */}
      <mesh position={[0, 1.22, 3.66]}>
        <cylinderGeometry args={[0.06, 0.06, 2.44]} />
        <meshStandardMaterial color={color} metalness={0.8} roughness={0.2} />
      </mesh>

      {/* Crossbar */}
      <mesh position={[0, 2.44, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.06, 0.06, 7.32]} />
        <meshStandardMaterial color={color} metalness={0.8} roughness={0.2} />
      </mesh>

      {/* Net back posts */}
      <mesh position={[side === 'left' ? -1 : 1, 1.22, -3.66]}>
        <cylinderGeometry args={[0.04, 0.04, 2.44]} />
        <meshStandardMaterial color={color} metalness={0.6} roughness={0.4} opacity={0.3} transparent />
      </mesh>
      <mesh position={[side === 'left' ? -1 : 1, 1.22, 3.66]}>
        <cylinderGeometry args={[0.04, 0.04, 2.44]} />
        <meshStandardMaterial color={color} metalness={0.6} roughness={0.4} opacity={0.3} transparent />
      </mesh>
    </group>
  )
}

// ─── Player rendering now uses PlayerInstances component (instanced rendering) ───
// Preserves all VibeGhost functionality: positions, colors, animations, labels, badges, glow rings
// Jersey number badge and Glow ring at feet are maintained in PlayerInstances component
// See src/components/scene/PlayerInstances.tsx for implementation details

// ─── Ball with trail ──────────────────────────────────────────────────────────

function Ball({ playing, activeGoal }: { playing: boolean; activeGoal: GoalEvent | null }) {
  const ballRef   = useRef<THREE.Mesh>(null)
  const posBuffer = useRef(new Float32Array(24 * 3))
  const bufIdx    = useRef(0)
  const t         = useRef(0)
  const trailGeo  = useRef<THREE.BufferGeometry>(new THREE.BufferGeometry())

  useFrame((_, delta) => {
    if (!ballRef.current) return
    t.current += delta * (playing ? 1.8 : 0.4)

    // Ball path: figure-8 when playing, gentle float when idle
    const x = playing
      ? Math.sin(t.current) * 22 + (activeGoal?.team === 'home' ? -5 : 5)
      : Math.sin(t.current * 0.5) * 3
    const z = playing
      ? Math.sin(t.current * 1.3) * 12
      : Math.cos(t.current * 0.4) * 2
    const y = 0.22 + Math.abs(Math.sin(t.current * 3)) * (playing ? 1.2 : 0.3)

    ballRef.current.position.set(x, y, z)

    // Update ring buffer trail — no push/splice
    const i = bufIdx.current * 3
    posBuffer.current[i]     = x
    posBuffer.current[i + 1] = y
    posBuffer.current[i + 2] = z
    bufIdx.current = (bufIdx.current + 1) % 24

    if (trailGeo.current) {
      trailGeo.current.setAttribute('position',
        new THREE.BufferAttribute(posBuffer.current.slice(), 3))
      trailGeo.current.attributes.position.needsUpdate = true
    }
  })

  return (
    <>
      {/* Ball */}
      <mesh ref={ballRef} position={[0, 0.22, 0]} castShadow>
        <sphereGeometry args={[0.22, 24, 24]} />
        <meshStandardMaterial color="#ffffff" metalness={0.2} roughness={0.3} />
      </mesh>

      {/* Ball inner pattern */}
      <mesh ref={ballRef} position={[0, 0.22, 0]}>
        <sphereGeometry args={[0.23, 24, 24]} />
        <meshBasicMaterial color="#000000" wireframe />
      </mesh>

      {/* Ball trail - now visible with THREE.Points */}
      <points>
        <bufferGeometry ref={trailGeo} />
        <pointsMaterial
          size={0.15}
          color="#ffffff"
          transparent
          opacity={0.6}
          sizeAttenuation
        />
      </points>
    </>
  )
}

// ─── Energy Orb ───────────────────────────────────────────────────────────────

function EnergyOrb({ mode, onClick }: { mode: SceneMode; onClick: () => void }) {
  const meshRef    = useRef<THREE.Mesh>(null)
  const innerRef   = useRef<THREE.Mesh>(null)
  const haloRef    = useRef<THREE.Mesh>(null)
  const t          = useRef(0)

  const colorMap: Record<SceneMode, string> = {
    idle:    '#c0c0ff',
    live:    '#7B2FFF',
    playing: '#00FFD1',
    sharing: '#FF6B6B',
  }
  const color = colorMap[mode]

  useFrame((_, delta) => {
    if (!meshRef.current || !innerRef.current || !haloRef.current) return
    t.current += delta
    const spd = mode === 'live' ? 3.5 : mode === 'playing' ? 2.0 : 1.2
    const s = 1 + Math.sin(t.current * spd) * 0.06
    meshRef.current.scale.setScalar(s)
    haloRef.current.scale.setScalar(s * 1.15)
    innerRef.current.rotation.y += delta * (mode === 'idle' ? 0.4 : 1.2)
    innerRef.current.rotation.x += delta * 0.3
  })

  return (
    <group
      position={[0, 4, 0]}
      onClick={(e) => { e.stopPropagation(); onClick() }}
      onPointerEnter={() => { document.body.style.cursor = 'pointer' }}
      onPointerLeave={() => { document.body.style.cursor = 'default' }}
    >
      {/* Halo glow (scaled duplicate behind) - halo trick */}
      <mesh ref={haloRef}>
        <sphereGeometry args={[0.9, 32, 32]} />
        <meshBasicMaterial
          color={color}
          transparent
          opacity={0.3}
        />
      </mesh>

      {/* Outer shell */}
      <mesh ref={meshRef}>
        <sphereGeometry args={[0.9, 32, 32]} />
        <meshStandardMaterial
          color={color}
          transparent
          opacity={0.4}
        />
      </mesh>

      {/* Inner solid */}
      <mesh ref={innerRef}>
        <icosahedronGeometry args={[0.6, 0]} />
        <meshStandardMaterial
          color={color}
          wireframe
        />
      </mesh>

      {/* Glow ring */}
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.0, 1.2, 32]} />
        <meshBasicMaterial color={color} transparent opacity={0.3} />
      </mesh>

      {/* Mode label */}
      <Html center distanceFactor={6} position={[0, -1.5, 0]}>
        <div
          style={{
            color: '#fff',
            fontSize: '11px',
            fontWeight: 600,
            textTransform: 'uppercase',
            letterSpacing: '1px',
            opacity: 0.8,
            pointerEvents: 'none',
          }}
        >
          {
            {
              idle:    'tap to start',
              live:    'live match',
              playing: 'replaying',
              sharing: 'preparing',
            }[mode]
          }
        </div>
      </Html>
    </group>
  )
}

// ─── Score HUD (3D) ───────────────────────────────────────────────────────────

function ScoreHUD({ goals }: { goals: GoalEvent[] }) {
  const home = goals.filter(g => g.team === 'home').length
  const away = goals.filter(g => g.team === 'away').length

  return (
    <Html position={[0, 8, 0]} center distanceFactor={10}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '16px',
          background: 'rgba(0,0,0,0.85)',
          backdropFilter: 'blur(12px)',
          padding: '10px 20px',
          borderRadius: '12px',
          border: '1px solid rgba(255,255,255,0.15)',
          fontSize: '16px',
          fontWeight: 700,
          color: '#fff',
          pointerEvents: 'none',
        }}
      >
        <span style={{ color: '#7B2FFF' }}>VIBE FC</span>
        <span style={{ fontSize: '20px' }}>{home} – {away}</span>
        <span style={{ color: '#00FFD1' }}>SHADOW FC</span>
      </div>
    </Html>
  )
}

// ─── Main 3D Scene ────────────────────────────────────────────────────────────

function Scene({
  mode,
  activeGoal,
  selectedPlayerId,
  selectedAura,
  onOrbClick,
  goals,
  onCinematicComplete,
}: {
  mode: SceneMode
  activeGoal: GoalEvent | null
  selectedPlayerId: number | null
  selectedAura: string | null
  onOrbClick: () => void
  goals: GoalEvent[]
  onCinematicComplete: () => void
}) {
  const { invalidate } = useThree()

  // Invalidate on state changes for demand-based rendering
  useFrame(() => {
    invalidate()
  })

  return (
    <>
      <PitchTextured />
      <GoalPost side="left" />
      <GoalPost side="right" />

      {/* Use PlayerInstances for optimized rendering with aura support */}
      <PlayerInstances 
        players={[...HOME_PLAYERS, ...AWAY_PLAYERS]} 
        selectedPlayerId={selectedPlayerId}
        auraId={selectedAura}
      />

      <Ball playing={mode === 'playing'} activeGoal={activeGoal} />
      <EnergyOrb mode={mode} onClick={onOrbClick} />
      <ScoreHUD goals={goals} />

      {/* Camera Director for cinematic replays */}
      <CameraDirector
        active={mode === 'playing'}
        goalEvent={activeGoal}
        onComplete={onCinematicComplete}
      />

      <ambientLight intensity={0.5} />
      <directionalLight position={[15, 25, 15]} intensity={1.2} castShadow />
      <hemisphereLight args={['#87ceeb', '#1a4d2e', 0.7]} />
    </>
  )
}

// ─── HTML UI Overlays ─────────────────────────────────────────────────────────

function GoalQueueUI({
  goals,
  onSelect,
}: {
  goals: GoalEvent[]
  onSelect: (g: GoalEvent) => void
}) {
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
      {goals.map(g => (
        <button
          key={g.id}
          onClick={() => onSelect(g)}
          style={{
            background: 'rgba(0,0,0,0.82)',
            backdropFilter: 'blur(10px)',
            border: `1.5px solid ${g.team === 'home' ? '#7B2FFF' : '#00FFD1'}`,
            borderRadius: '12px',
            padding: '10px 16px',
            color: '#fff',
            fontSize: '13px',
            cursor: 'pointer',
            textAlign: 'left',
            flexShrink: 0,
            transition: 'transform 0.15s',
            minWidth: '120px',
          }}
          onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.transform = 'scale(1.05) translateY(-3px)' }}
          onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.transform = 'scale(1) translateY(0)' }}
        >
          <div style={{ fontWeight: 600 }}>{g.playerName}</div>
          <div style={{ fontSize: '11px', opacity: 0.7, marginTop: '2px' }}>
            {g.minute}' · xG {g.xG.toFixed(2)}
            {g.xG < 0.1 ? ' ⚡' : ''}
          </div>
          <div style={{ fontSize: '10px', opacity: 0.6, marginTop: '2px' }}>{g.score}</div>
        </button>
      ))}
    </div>
  )
}

function ActiveGoalBannerUI({ goal }: { goal: GoalEvent | null }) {
  if (!goal) return null
  const c = goal.team === 'home' ? '#7B2FFF' : '#00FFD1'

  return (
    <div
      style={{
        position: 'absolute',
        top: '20px',
        left: '50%',
        transform: 'translateX(-50%)',
        background: `linear-gradient(135deg, ${c}, ${c}dd)`,
        padding: '12px 24px',
        borderRadius: '12px',
        fontSize: '14px',
        fontWeight: 700,
        color: '#fff',
        textAlign: 'center',
        zIndex: 100,
        boxShadow: `0 4px 20px ${c}66`,
      }}
    >
      <div style={{ fontSize: '10px', opacity: 0.9, marginBottom: '2px' }}>GOAL REPLAY</div>
      <div>{goal.playerName}</div>
      <div style={{ fontSize: '11px', opacity: 0.85, marginTop: '2px' }}>
        {goal.minute}' · xG {goal.xG.toFixed(2)}
        {goal.xG < 0.1 ? ' · WORLDIE ' : ' · '}
        {goal.score}
      </div>
    </div>
  )
}

function ActionBarUI({
  mode,
  onShare,
  onAura,
  audioEnabled,
  onToggleAudio,
}: {
  mode: SceneMode
  onShare: () => void
  onAura: () => void
  audioEnabled: boolean
  onToggleAudio: () => void
}) {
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
          borderRadius: '10px',
          padding: '12px 20px',
          fontSize: '13px',
          fontWeight: 600,
          cursor: mode === 'playing' ? 'pointer' : 'not-allowed',
          background: mode === 'playing' ? '#7B2FFF' : 'rgba(123,47,255,0.3)',
          color: '#fff',
          opacity: mode === 'playing' ? 1 : 0.5,
          border: 'none',
          transition: 'all 0.15s',
        }}
      >
        Share Replay
      </button>
      <button
        onClick={onAura}
        style={{
          borderRadius: '10px',
          padding: '12px 20px',
          fontSize: '13px',
          fontWeight: 600,
          cursor: 'pointer',
          background: 'rgba(255,255,255,0.1)',
          color: '#fff',
          border: '1px solid rgba(255,255,255,0.2)',
          transition: 'all 0.15s',
        }}
      >
        Aura Skins
      </button>
      <button
        onClick={onToggleAudio}
        style={{
          borderRadius: '10px',
          padding: '12px 20px',
          fontSize: '13px',
          fontWeight: 600,
          cursor: 'pointer',
          background: audioEnabled ? 'rgba(0,255,209,0.1)' : 'rgba(255,255,255,0.05)',
          color: '#fff',
          border: `1px solid ${audioEnabled ? '#00FFD1' : 'rgba(255,255,255,0.2)'}`,
          transition: 'all 0.15s',
        }}
      >
        {audioEnabled ? '🔊 Audio On' : '🔇 Audio Off'}
      </button>
    </div>
  )
}

function ShareModalUI({ 
  onClose, 
  onExport 
}: { 
  onClose: () => void
  onExport: (format: 'webm' | 'gif' | 'mp4') => void
}) {
  const [exporting, setExporting] = useState(false)
  const [exportFormat, setExportFormat] = useState<string | null>(null)

  const handleExport = async (format: 'webm' | 'gif' | 'mp4') => {
    setExporting(true)
    setExportFormat(format)
    try {
      await onExport(format)
    } finally {
      setExporting(false)
      setExportFormat(null)
    }
  }

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.88)',
        backdropFilter: 'blur(10px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000,
      }}
    >
      <div
        onClick={e => e.stopPropagation()}
        style={{
          background: '#111',
          border: '1px solid rgba(123,47,255,0.6)',
          borderRadius: '18px',
          padding: '24px',
          width: '100%',
          maxWidth: '380px',
          margin: '0 16px',
        }}
      >
        <h3 style={{ fontSize: '18px', fontWeight: 700, marginBottom: '16px', color: '#fff' }}>
          Export Goal Replay
        </h3>
        {[
          { format: 'webm' as const, label: 'WebM Video', sub: 'Instant · Chrome & Android', color: '#7B2FFF' },
          { format: 'gif' as const, label: 'GIF', sub: 'Universal · All platforms', color: '#00FFD1' },
          { format: 'mp4' as const, label: 'MP4 HD', sub: 'Premium · Best quality', color: '#FFB800' },
        ].map(opt => (
          <button
            key={opt.label}
            onClick={() => handleExport(opt.format)}
            disabled={exporting}
            style={{
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              width: '100%',
              background: `${opt.color}0f`,
              border: `1px solid ${opt.color}33`,
              borderRadius: '10px',
              padding: '12px 16px',
              color: '#fff',
              fontSize: '14px',
              cursor: exporting ? 'not-allowed' : 'pointer',
              marginBottom: '8px',
              fontFamily: 'sans-serif',
              transition: 'background 0.15s',
              opacity: exporting && exportFormat !== opt.format ? 0.5 : 1,
            }}
          >
            <div>
              <div style={{ fontWeight: 600 }}>
                {exporting && exportFormat === opt.format ? 'Exporting...' : opt.label}
              </div>
              <div style={{ fontSize: '11px', opacity: 0.6, marginTop: '2px' }}>{opt.sub}</div>
            </div>
          </button>
        ))}
        <button
          onClick={onClose}
          disabled={exporting}
          style={{
            width: '100%',
            marginTop: '12px',
            padding: '10px',
            background: 'rgba(255,255,255,0.05)',
            border: '1px solid rgba(255,255,255,0.1)',
            borderRadius: '8px',
            color: '#fff',
            fontSize: '13px',
            cursor: exporting ? 'not-allowed' : 'pointer',
            opacity: exporting ? 0.5 : 1,
          }}
        >
          Close
        </button>
      </div>
    </div>
  )
}

function AuraSelectorUI({ 
  onClose, 
  onApply 
}: { 
  onClose: () => void
  onApply: (auraId: string) => void
}) {
  const [selectedAura, setSelectedAura] = useState<string | null>(null)
  const [generatingCustom, setGeneratingCustom] = useState(false)
  const [customAura, setCustomAura] = useState<{ id: string; name: string; primary: string; secondary: string; desc: string } | null>(null)

  const presetAuras = [
    { id: 'phantom', name: 'Phantom', primary: '#4B0082', secondary: '#000000', desc: 'Wraith-like silence' },
    { id: 'solar', name: 'Solar', primary: '#FFBF00', secondary: '#FF4500', desc: 'Incandescent flare' },
    { id: 'arctic', name: 'Arctic', primary: '#00FFFF', secondary: '#00CED1', desc: 'Sub-zero composure' },
    { id: 'void', name: 'Void', primary: '#1A1A1A', secondary: '#000000', desc: 'Gravity collapses' },
    { id: 'nova', name: 'Nova', primary: '#FFFFFF', secondary: '#E0E0E0', desc: 'Stellar explosion' },
    { id: 'circuit', name: 'Circuit', primary: '#39FF14', secondary: '#006400', desc: 'Systemic precision' },
  ]

  const allAuras = customAura ? [...presetAuras, customAura] : presetAuras

  const handleGenerateCustom = async () => {
    setGeneratingCustom(true)
    try {
      // Call Groq API to generate custom aura
      const response = await fetch('/api/aura', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          goalEvent: {
            id: 'custom',
            matchId: 'custom',
            minute: 45,
            playerName: 'Custom Player',
            playerId: 'custom',
            team: 'home',
            competition: 'Custom League',
            timestamp: new Date().toISOString(),
            ballPath: [[0, 0, 0]],
            xG: 0.5,
            match: {
              id: 'custom',
              homeTeam: 'Team A',
              awayTeam: 'Team B',
              homeScore: 0,
              awayScore: 0,
              minute: 45,
              competition: 'Custom League',
              season: '2024',
            },
            scorer: {
              id: 'custom',
              name: 'Custom Player',
              teamId: 'home',
              teamName: 'Team A',
              number: 10,
              position: 'FW',
            },
          },
          playerStats: {
            id: 'custom',
            name: 'Custom Player',
            teamId: 'home',
            teamName: 'Team A',
            number: 10,
            position: 'FW',
          },
        }),
      })

      if (!response.ok) {
        throw new Error('Failed to generate custom aura')
      }

      const data = await response.json()
      const aura = data.auraProfile

      setCustomAura({
        id: aura.id,
        name: aura.name,
        primary: aura.primaryColor,
        secondary: aura.secondaryColor,
        desc: aura.description,
      })
      setSelectedAura(aura.id)
    } catch (error) {
      console.error('Error generating custom aura:', error)
      alert('Failed to generate custom aura. Please try again.')
    } finally {
      setGeneratingCustom(false)
    }
  }

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.88)',
        backdropFilter: 'blur(10px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000,
      }}
    >
      <div
        onClick={e => e.stopPropagation()}
        style={{
          background: '#111',
          border: '1px solid rgba(123,47,255,0.6)',
          borderRadius: '18px',
          padding: '24px',
          width: '100%',
          maxWidth: '420px',
          maxHeight: '80vh',
          overflow: 'auto',
          margin: '0 16px',
        }}
      >
        <h3 style={{ fontSize: '18px', fontWeight: 700, marginBottom: '8px', color: '#fff' }}>
          Aura Skins
        </h3>
        <p style={{ fontSize: '13px', opacity: 0.7, marginBottom: '20px', color: '#fff' }}>
          Choose a visual theme for your player silhouettes
        </p>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
          {allAuras.map(aura => (
            <button
              key={aura.id}
              onClick={() => setSelectedAura(aura.id)}
              style={{
                background: selectedAura === aura.id 
                  ? `linear-gradient(135deg, ${aura.primary}33, ${aura.secondary}33)`
                  : 'rgba(255,255,255,0.05)',
                border: selectedAura === aura.id
                  ? `2px solid ${aura.primary}`
                  : '1px solid rgba(255,255,255,0.1)',
                borderRadius: '12px',
                padding: '16px',
                cursor: 'pointer',
                textAlign: 'left',
                transition: 'all 0.2s',
              }}
            >
              <div style={{ display: 'flex', gap: '8px', marginBottom: '8px' }}>
                <div
                  style={{
                    width: '24px',
                    height: '24px',
                    borderRadius: '50%',
                    background: aura.primary,
                    border: '2px solid rgba(255,255,255,0.2)',
                  }}
                />
                <div
                  style={{
                    width: '24px',
                    height: '24px',
                    borderRadius: '50%',
                    background: aura.secondary,
                    border: '2px solid rgba(255,255,255,0.2)',
                  }}
                />
              </div>
              <div style={{ fontWeight: 600, fontSize: '14px', color: '#fff', marginBottom: '4px' }}>
                {aura.name}
                {aura.id === customAura?.id && ' ✨'}
              </div>
              <div style={{ fontSize: '11px', opacity: 0.6, color: '#fff' }}>
                {aura.desc}
              </div>
            </button>
          ))}
        </div>

        <button
          onClick={handleGenerateCustom}
          disabled={generatingCustom}
          style={{
            width: '100%',
            marginTop: '20px',
            padding: '12px',
            background: generatingCustom 
              ? 'rgba(123,47,255,0.3)' 
              : 'linear-gradient(135deg, #7B2FFF, #9F7AEA)',
            border: '1px solid rgba(123,47,255,0.6)',
            borderRadius: '10px',
            color: '#fff',
            fontSize: '13px',
            fontWeight: 600,
            cursor: generatingCustom ? 'not-allowed' : 'pointer',
            transition: 'all 0.2s',
          }}
        >
          {generatingCustom ? '🎨 Generating with Groq AI...' : '✨ Generate AI Custom Aura'}
        </button>

        <div
          style={{
            marginTop: '12px',
            padding: '12px',
            background: 'rgba(123,47,255,0.1)',
            border: '1px solid rgba(123,47,255,0.3)',
            borderRadius: '10px',
          }}
        >
          <div style={{ fontSize: '11px', opacity: 0.7, color: '#fff' }}>
            AI-generated auras use Groq's llama-3.3-70b-versatile model to create unique color schemes and descriptions based on player style and goal context.
          </div>
        </div>

        <div style={{ display: 'flex', gap: '8px', marginTop: '16px' }}>
          <button
            onClick={() => {
              if (selectedAura) {
                onApply(selectedAura)
              }
            }}
            disabled={!selectedAura}
            style={{
              flex: 1,
              padding: '12px',
              background: selectedAura ? '#7B2FFF' : 'rgba(123,47,255,0.3)',
              border: 'none',
              borderRadius: '8px',
              color: '#fff',
              fontSize: '13px',
              fontWeight: 600,
              cursor: selectedAura ? 'pointer' : 'not-allowed',
              opacity: selectedAura ? 1 : 0.5,
            }}
          >
            Apply Aura
          </button>
          <button
            onClick={onClose}
            style={{
              flex: 1,
              padding: '12px',
              background: 'rgba(255,255,255,0.05)',
              border: '1px solid rgba(255,255,255,0.1)',
              borderRadius: '8px',
              color: '#fff',
              fontSize: '13px',
              cursor: 'pointer',
            }}
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  )
}

// ─── Root Component ───────────────────────────────────────────────────────────

export default function VeltroApp() {
  const [mode, setMode]                     = useState<SceneMode>('idle')
  const [activeGoal, setActiveGoal]         = useState<GoalEvent | null>(null)
  const [selectedPlayer, setSelectedPlayer] = useState<number | null>(null)
  const [showShare, setShowShare]           = useState(false)
  const [showAura, setShowAura]             = useState(false)
  const [selectedAura, setSelectedAura]     = useState<string | null>(null)
  const [goals]                             = useState(MOCK_GOALS)
  const [qualityLevel, setQualityLevel]     = useState<'high' | 'low'>('high')
  const [cinematicActive, setCinematicActive] = useState(false)
  const [audioEnabled, setAudioEnabled]     = useState(true)
  const canvasRef                           = useRef<HTMLCanvasElement | null>(null)
  const crowdEngineRef                      = useRef<CrowdSoundEngine | null>(null)

  // Initialize crowd sound engine
  useEffect(() => {
    crowdEngineRef.current = new CrowdSoundEngine()
    
    // Unlock audio on first user interaction
    const unlockAudio = () => {
      crowdEngineRef.current?.resume()
      document.removeEventListener('click', unlockAudio)
      document.removeEventListener('touchstart', unlockAudio)
    }
    
    document.addEventListener('click', unlockAudio)
    document.addEventListener('touchstart', unlockAudio)
    
    return () => {
      document.removeEventListener('click', unlockAudio)
      document.removeEventListener('touchstart', unlockAudio)
    }
  }, [])

  const handleOrbClick = useCallback(() => {
    setMode(prev => {
      const seq: SceneMode[] = ['idle', 'live', 'playing', 'idle']
      return seq[(seq.indexOf(prev) + 1) % seq.length]
    })
  }, [])

  const handleGoalSelect = useCallback((g: GoalEvent) => {
    setActiveGoal(g)
    setMode('playing')
    setCinematicActive(true)
    
    // Play crowd roar based on xG (lower xG = more spectacular = louder)
    if (audioEnabled && crowdEngineRef.current) {
      const importance = 1.0 // Can be adjusted based on match context
      crowdEngineRef.current.playGoalRoar(g.xG, importance)
    }
    
    // Highlight the scorer
    const scorer = [...HOME_PLAYERS, ...AWAY_PLAYERS].find(p => p.name === g.playerName)
    if (scorer) setSelectedPlayer(scorer.id)
    setTimeout(() => setSelectedPlayer(null), 4000)
  }, [audioEnabled])

  const handleCinematicComplete = useCallback(() => {
    setCinematicActive(false)
  }, [])

  const handleExport = useCallback(async (format: 'webm' | 'gif' | 'mp4') => {
    if (!canvasRef.current) {
      alert('Canvas not ready. Please try again.')
      return
    }

    const canvas = canvasRef.current
    const durationMs = 6000 // 6 seconds replay

    try {
      let blob: Blob
      let mimeType: ShareMimeType

      if (format === 'webm') {
        // WebM: Instant real-time recording
        blob = await recordCanvas(canvas, durationMs)
        mimeType = 'video/webm'
      } else if (format === 'gif') {
        // GIF: Capture frames and encode
        const fps = 15
        const frameCount = Math.floor((durationMs / 1000) * fps)
        const frames: ImageData[] = []
        
        // Capture frames
        for (let i = 0; i < frameCount; i++) {
          await new Promise(resolve => setTimeout(resolve, 1000 / fps))
          const ctx = canvas.getContext('2d')
          if (ctx) {
            frames.push(ctx.getImageData(0, 0, canvas.width, canvas.height))
          }
        }
        
        blob = await encodeGif(frames, fps)
        mimeType = 'image/gif'
      } else {
        // MP4: Premium transcode
        const caps = detectCapabilities()
        if (caps.deviceMemory < 8) {
          alert('MP4 export requires 8GB+ RAM. Please use WebM or GIF format.')
          return
        }
        
        const webmBlob = await recordCanvas(canvas, durationMs)
        blob = await encodeMP4Premium(webmBlob)
        mimeType = 'video/mp4'
      }

      // Share or download
      if (activeGoal) {
        await shareBlob({
          blob,
          mimeType,
          filename: `veltro-goal-${activeGoal.playerName}.${format}`,
          title: `${activeGoal.playerName} - ${activeGoal.minute}' Goal`,
          goalEvent: {
            id: activeGoal.id,
            matchId: 'mock-match',
            minute: activeGoal.minute,
            playerName: activeGoal.playerName,
            playerId: activeGoal.playerName.toLowerCase().replace(/\s+/g, '-'),
            team: activeGoal.team,
            competition: 'Mock League',
            timestamp: new Date().toISOString(),
            ballPath: [[0, 0, 0]],
            xG: activeGoal.xG,
            match: {
              id: 'mock-match',
              homeTeam: 'VIBE FC',
              awayTeam: 'SHADOW FC',
              homeScore: 0,
              awayScore: 0,
              minute: activeGoal.minute,
              competition: 'Mock League',
              season: '2024',
            },
            scorer: {
              id: activeGoal.playerName.toLowerCase().replace(/\s+/g, '-'),
              name: activeGoal.playerName,
              teamId: activeGoal.team,
              teamName: activeGoal.team === 'home' ? 'VIBE FC' : 'SHADOW FC',
              number: 10,
              position: 'FW',
            },
          },
        })
      }

      setShowShare(false)
    } catch (error) {
      console.error('Export failed:', error)
      alert(`Export failed: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }, [activeGoal])

  return (
    <div style={{ position: 'fixed', inset: 0, background: '#000' }}>
      {/* 3D Canvas with demand-based rendering */}
      <Canvas
        shadows
        camera={{ position: [0, 45, 65], fov: 50 }}
        gl={{ antialias: true, alpha: false }}
        frameloop="demand"
        onCreated={({ gl }) => {
          canvasRef.current = gl.domElement
        }}
      >
        <Suspense fallback={null}>
          {/* Performance Monitor for adaptive quality */}
          <PerformanceMonitor
            onDecline={() => {
              // Reduce quality when FPS drops below 50
              setQualityLevel('low')
            }}
            onIncline={() => {
              // Restore quality when performance improves
              setQualityLevel('high')
            }}
          >
            <Scene
              mode={mode}
              activeGoal={activeGoal}
              selectedPlayerId={selectedPlayer}
              selectedAura={selectedAura}
              onOrbClick={handleOrbClick}
              goals={goals}
              onCinematicComplete={handleCinematicComplete}
            />
          </PerformanceMonitor>
          <OrbitControls
            enablePan={false}
            minDistance={30}
            maxDistance={100}
            maxPolarAngle={Math.PI / 2.1}
            enabled={!cinematicActive}
          />
          <AdaptiveDpr pixelated />
        </Suspense>
      </Canvas>

      {/* HTML overlays */}
      <ActiveGoalBannerUI goal={activeGoal} />
      <GoalQueueUI goals={goals} onSelect={handleGoalSelect} />
      <ActionBarUI 
        mode={mode} 
        onShare={() => setShowShare(true)}
        onAura={() => setShowAura(true)}
        audioEnabled={audioEnabled}
        onToggleAudio={() => setAudioEnabled(!audioEnabled)}
      />

      {/* Share modal */}
      {showShare && (
        <ShareModalUI 
          onClose={() => setShowShare(false)}
          onExport={handleExport}
        />
      )}

      {/* Aura selector modal */}
      {showAura && (
        <AuraSelectorUI 
          onClose={() => setShowAura(false)}
          onApply={(auraId) => {
            setSelectedAura(auraId)
            setShowAura(false)
          }}
        />
      )}
    </div>
  )
}
