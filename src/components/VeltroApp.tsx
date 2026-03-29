'use client'

import { useRef, useState, useCallback, Suspense } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { Html, OrbitControls, AdaptiveDpr, PerformanceMonitor, Line } from '@react-three/drei'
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

// ─── Pitch ────────────────────────────────────────────────────────────────────

function Pitch() {
  return (
    <group position={[0, 0, 0]}>
      {/* Base grass */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow position={[0, 0, 0]}>
        <planeGeometry args={[105, 68]} />
        <meshStandardMaterial color="#1a4d2e" />
      </mesh>

      {/* Alternating grass stripes */}
      {Array.from({ length: 9 }).map((_, i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[-52.5 + i * 11.67, 0.001, 0]}>
          <planeGeometry args={[11.67, 68]} />
          <meshStandardMaterial color={i % 2 === 0 ? '#1a5030' : '#1a4828'} />
        </mesh>
      ))}

      {/* Outline */}
      <lineSegments position={[0, 0.02, 0]}>
        <edgesGeometry args={[new THREE.PlaneGeometry(105, 68)]} />
        <lineBasicMaterial color="#ffffff" linewidth={2} />
      </lineSegments>

      {/* White lines - boundary */}
      {[
        [-52.5, 0, 105, 0.15],
        [ 52.5, 0, 105, 0.15],
        [0, -34, 0.15, 68],
        [0,  34, 0.15, 68],
      ].map(([x, y, w, h], i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.02, y]}>
          <planeGeometry args={[w, h]} />
          <meshBasicMaterial color="#ffffff" />
        </mesh>
      ))}

      {/* Halfway line */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <planeGeometry args={[0.15, 68]} />
        <meshBasicMaterial color="#ffffff" />
      </mesh>

      {/* Center circle */}
      {Array.from({ length: 48 }).map((_, i) => {
        const a = (i / 48) * Math.PI * 2
        const a2 = ((i + 1) / 48) * Math.PI * 2
        const r = 9.15
        return (
          <Line
            key={i}
            points={[
              [Math.cos(a) * r, 0.02, Math.sin(a) * r],
              [Math.cos(a2) * r, 0.02, Math.sin(a2) * r],
            ]}
            color="#ffffff"
            lineWidth={1.5}
          />
        )
      })}

      {/* Center spot */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
        <circleGeometry args={[0.15, 16]} />
        <meshBasicMaterial color="#ffffff" />
      </mesh>

      {/* Left penalty area */}
      {[
        [-41.25, 0,    0.15, 40.32],
        [-52.5,  0,    0.15, 40.32],
        [-46.9,  20.16, 11.2, 0.15],
        [-46.9, -20.16, 11.2, 0.15],
      ].map(([x, y, w, h], i) => (
        <mesh key={`lpa-${i}`} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.02, y]}>
          <planeGeometry args={[w, h]} />
          <meshBasicMaterial color="#ffffff" />
        </mesh>
      ))}

      {/* Right penalty area */}
      {[
        [ 41.25, 0,    0.15, 40.32],
        [ 52.5,  0,    0.15, 40.32],
        [ 46.9,  20.16, 11.2, 0.15],
        [ 46.9, -20.16, 11.2, 0.15],
      ].map(([x, y, w, h], i) => (
        <mesh key={`rpa-${i}`} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.02, y]}>
          <planeGeometry args={[w, h]} />
          <meshBasicMaterial color="#ffffff" />
        </mesh>
      ))}
    </group>
  )
}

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

// ─── Vibe-Ghost Player — NO CapsuleGeometry (compatibility fix) ───────────────
// Uses CylinderGeometry (body) + SphereGeometry (head)
// Works on ALL Three.js versions including r128+

function VibeGhost({ player, selected }: { player: PlayerData; selected: boolean }) {
  const groupRef = useRef<THREE.Group>(null)
  const t = useRef(Math.random() * Math.PI * 2)

  const color = player.team === 'home' ? '#7B2FFF' : '#00FFD1'
  const emissive = player.team === 'home' ? '#3a0f8f' : '#006655'

  useFrame((_, delta) => {
    if (!groupRef.current) return
    t.current += delta * (selected ? 2.5 : 0.8)

    // Gentle bob animation
    groupRef.current.position.y = player.position[1] === 0
      ? Math.sin(t.current) * 0.08
      : player.position[1] + Math.sin(t.current) * 0.08

    if (selected) {
      groupRef.current.rotation.y += delta * 1.2
    }
  })

  return (
    <group ref={groupRef} position={[player.position[0], 0, player.position[2]]}>
      {/* Body — CylinderGeometry works on all Three.js versions */}
      <mesh position={[0, 0.8, 0]} castShadow>
        <cylinderGeometry args={[0.35, 0.35, 1.6, 12]} />
        <meshStandardMaterial
          color={color}
          emissive={emissive}
          emissiveIntensity={selected ? 0.9 : 0.5}
          transparent
          opacity={0.75}
        />
      </mesh>

      {/* Head — SphereGeometry works on all Three.js versions */}
      <mesh position={[0, 1.8, 0]} castShadow>
        <sphereGeometry args={[0.28, 16, 16]} />
        <meshStandardMaterial
          color={color}
          emissive={emissive}
          emissiveIntensity={selected ? 1.0 : 0.6}
          transparent
          opacity={0.8}
        />
      </mesh>

      {/* Glow ring at feet */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
        <ringGeometry args={[0.4, 0.55, 24]} />
        <meshBasicMaterial
          color={color}
          transparent
          opacity={selected ? 0.7 : 0.3}
        />
      </mesh>

      {/* Jersey number badge */}
      <mesh position={[0, 1.2, 0.36]}>
        <circleGeometry args={[0.18, 16]} />
        <meshBasicMaterial color="#ffffff" />
      </mesh>

      {/* Name label — Html from drei renders in 3D space */}
      <Html
        position={[0, 2.5, 0]}
        center
        distanceFactor={8}
        style={{
          pointerEvents: 'none',
          userSelect: 'none',
          transition: 'opacity 0.2s',
          opacity: selected ? 1 : 0.7,
        }}
      >
        <div
          style={{
            background: selected ? color : 'rgba(0,0,0,0.75)',
            color: selected ? '#000' : '#fff',
            padding: '3px 8px',
            borderRadius: '6px',
            fontSize: '11px',
            fontWeight: 600,
            whiteSpace: 'nowrap',
            border: selected ? `2px solid ${color}` : '1px solid rgba(255,255,255,0.2)',
            boxShadow: selected ? `0 0 12px ${color}` : 'none',
          }}
        >
          {player.number} {player.name}
        </div>
      </Html>
    </group>
  )
}

// ─── Ball with trail ──────────────────────────────────────────────────────────

function Ball({ playing, activeGoal }: { playing: boolean; activeGoal: GoalEvent | null }) {
  const ballRef   = useRef<THREE.Mesh>(null)
  const posBuffer = useRef(new Float32Array(24 * 3))
  const bufIdx    = useRef(0)
  const t         = useRef(0)
  const trailGeo  = useRef(new THREE.BufferGeometry())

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
    </>
  )
}

// ─── Energy Orb ───────────────────────────────────────────────────────────────

function EnergyOrb({ mode, onClick }: { mode: SceneMode; onClick: () => void }) {
  const meshRef    = useRef<THREE.Mesh>(null)
  const innerRef   = useRef<THREE.Mesh>(null)
  const t          = useRef(0)

  const colorMap: Record<SceneMode, string> = {
    idle:    '#c0c0ff',
    live:    '#7B2FFF',
    playing: '#00FFD1',
    sharing: '#FF6B6B',
  }
  const color = colorMap[mode]

  useFrame((_, delta) => {
    if (!meshRef.current || !innerRef.current) return
    t.current += delta
    const spd = mode === 'live' ? 3.5 : mode === 'playing' ? 2.0 : 1.2
    const s = 1 + Math.sin(t.current * spd) * 0.06
    meshRef.current.scale.setScalar(s)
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
      {/* Outer shell */}
      <mesh ref={meshRef}>
        <sphereGeometry args={[0.9, 32, 32]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={0.8}
          transparent
          opacity={0.4}
        />
      </mesh>

      {/* Inner solid */}
      <mesh ref={innerRef}>
        <icosahedronGeometry args={[0.6, 0]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={1.2}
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
  onOrbClick,
  goals,
}: {
  mode: SceneMode
  activeGoal: GoalEvent | null
  selectedPlayerId: number | null
  onOrbClick: () => void
  goals: GoalEvent[]
}) {
  return (
    <>
      <Pitch />
      <GoalPost side="left" />
      <GoalPost side="right" />

      {HOME_PLAYERS.map(p => (
        <VibeGhost key={p.id} player={p} selected={p.id === selectedPlayerId} />
      ))}

      {AWAY_PLAYERS.map(p => (
        <VibeGhost key={p.id} player={p} selected={p.id === selectedPlayerId} />
      ))}

      <Ball playing={mode === 'playing'} activeGoal={activeGoal} />
      <EnergyOrb mode={mode} onClick={onOrbClick} />
      <ScoreHUD goals={goals} />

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
}: {
  mode: SceneMode
  onShare: () => void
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
        onClick={() => alert('Aura system — coming soon')}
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
    </div>
  )
}

function ShareModalUI({ onClose }: { onClose: () => void }) {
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
          { label: 'WebM Video', sub: 'Instant · Chrome & Android', color: '#7B2FFF' },
          { label: 'GIF',        sub: 'Universal · All platforms',  color: '#00FFD1' },
          { label: 'MP4 HD',     sub: 'Premium · Best quality',     color: '#FFB800' },
        ].map(opt => (
          <button
            key={opt.label}
            onClick={() => alert(`${opt.label} — connect recording pipeline`)}
            style={{
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              width: '100%',
              background: `${opt.color}0f`,
              border: `1px solid ${opt.color}33`,
              borderRadius: '10px',
              padding: '12px 16px',
              color: '#fff',
              fontSize: '14px',
              cursor: 'pointer',
              marginBottom: '8px',
              fontFamily: 'sans-serif',
              transition: 'background 0.15s',
            }}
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

// ─── Root Component ───────────────────────────────────────────────────────────

export default function VeltroApp() {
  const [mode, setMode]                     = useState<SceneMode>('idle')
  const [activeGoal, setActiveGoal]         = useState<GoalEvent | null>(null)
  const [selectedPlayer, setSelectedPlayer] = useState<number | null>(null)
  const [showShare, setShowShare]           = useState(false)
  const [goals]                             = useState(MOCK_GOALS)

  const handleOrbClick = useCallback(() => {
    setMode(prev => {
      const seq: SceneMode[] = ['idle', 'live', 'playing', 'idle']
      return seq[(seq.indexOf(prev) + 1) % seq.length]
    })
  }, [])

  const handleGoalSelect = useCallback((g: GoalEvent) => {
    setActiveGoal(g)
    setMode('playing')
    // Highlight the scorer
    const scorer = [...HOME_PLAYERS, ...AWAY_PLAYERS].find(p => p.name === g.playerName)
    if (scorer) setSelectedPlayer(scorer.id)
    setTimeout(() => setSelectedPlayer(null), 4000)
  }, [])

  return (
    <div style={{ position: 'fixed', inset: 0, background: '#000' }}>
      {/* 3D Canvas */}
      <Canvas
        shadows
        camera={{ position: [0, 45, 65], fov: 50 }}
        gl={{ antialias: true, alpha: false }}
      >
        <Suspense fallback={null}>
          <Scene
            mode={mode}
            activeGoal={activeGoal}
            selectedPlayerId={selectedPlayer}
            onOrbClick={handleOrbClick}
            goals={goals}
          />
          <OrbitControls
            enablePan={false}
            minDistance={30}
            maxDistance={100}
            maxPolarAngle={Math.PI / 2.1}
          />
          <AdaptiveDpr pixelated />
        </Suspense>
      </Canvas>

      {/* HTML overlays */}
      <ActiveGoalBannerUI goal={activeGoal} />
      <GoalQueueUI goals={goals} onSelect={handleGoalSelect} />
      <ActionBarUI mode={mode} onShare={() => setShowShare(true)} />

      {/* Share modal */}
      {showShare && <ShareModalUI onClose={() => setShowShare(false)} />}
    </div>
  )
}
