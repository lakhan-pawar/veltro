'use client'

import { useRef, useState, useEffect } from 'react'
import { useFrame } from '@react-three/fiber'
import { Instances, Instance, Html } from '@react-three/drei'
import * as THREE from 'three'

interface PlayerData {
  id: number
  name: string
  number: number
  position: [number, number, number]
  team: 'home' | 'away'
}

interface PlayerInstancesProps {
  players: PlayerData[]
  selectedPlayerId: number | null
  auraId?: string | null
}

export function PlayerInstances({ players, selectedPlayerId, auraId }: PlayerInstancesProps) {
  const [customAuraColors, setCustomAuraColors] = useState<{ primary: string; secondary: string } | null>(null)

  // Preset aura color mapping
  const presetAuraColors: Record<string, { primary: string; secondary: string }> = {
    phantom: { primary: '#4B0082', secondary: '#000000' },
    solar: { primary: '#FFBF00', secondary: '#FF4500' },
    arctic: { primary: '#00FFFF', secondary: '#00CED1' },
    void: { primary: '#1A1A1A', secondary: '#000000' },
    nova: { primary: '#FFFFFF', secondary: '#E0E0E0' },
    circuit: { primary: '#39FF14', secondary: '#006400' },
  }

  // Fetch custom aura colors if auraId is not a preset
  useEffect(() => {
    if (auraId && !presetAuraColors[auraId]) {
      // This is a custom aura ID, fetch from API
      fetch(`/api/aura?id=${auraId}`)
        .then(res => res.json())
        .then(data => {
          if (data.auraProfile) {
            setCustomAuraColors({
              primary: data.auraProfile.primaryColor,
              secondary: data.auraProfile.secondaryColor,
            })
          }
        })
        .catch(err => console.error('Failed to fetch custom aura:', err))
    } else {
      setCustomAuraColors(null)
    }
  }, [auraId])

  // Determine which colors to use
  const auraColors = auraId 
    ? (presetAuraColors[auraId] || customAuraColors)
    : undefined

  return (
    <>
      {players.map(player => (
        <PlayerInstance
          key={player.id}
          player={player}
          selected={player.id === selectedPlayerId}
          auraColors={auraColors}
        />
      ))}
    </>
  )
}

function PlayerInstance({ 
  player, 
  selected, 
  auraColors 
}: { 
  player: PlayerData
  selected: boolean
  auraColors?: { primary: string; secondary: string }
}) {
  const groupRef = useRef<THREE.Group>(null)
  const t = useRef(Math.random() * Math.PI * 2)

  // Use aura colors if provided, otherwise use team colors
  const color = auraColors 
    ? auraColors.primary 
    : (player.team === 'home' ? '#7B2FFF' : '#00FFD1')
  
  const secondaryColor = auraColors?.secondary || color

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
      {/* Halo glow (scaled duplicate behind) - halo trick for zero shader cost */}
      <mesh position={[0, 0.8, 0]} scale={1.1}>
        <cylinderGeometry args={[0.35, 0.35, 1.6, 12]} />
        <meshBasicMaterial
          color={color}
          transparent
          opacity={selected ? 0.4 : 0.2}
        />
      </mesh>

      {/* Body — CylinderGeometry */}
      <mesh position={[0, 0.8, 0]} castShadow>
        <cylinderGeometry args={[0.35, 0.35, 1.6, 12]} />
        <meshStandardMaterial
          color={color}
          transparent
          opacity={0.75}
        />
      </mesh>

      {/* Halo glow for head */}
      <mesh position={[0, 1.8, 0]} scale={1.1}>
        <sphereGeometry args={[0.28, 16, 16]} />
        <meshBasicMaterial
          color={color}
          transparent
          opacity={selected ? 0.4 : 0.2}
        />
      </mesh>

      {/* Head — SphereGeometry */}
      <mesh position={[0, 1.8, 0]} castShadow>
        <sphereGeometry args={[0.28, 16, 16]} />
        <meshStandardMaterial
          color={color}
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
