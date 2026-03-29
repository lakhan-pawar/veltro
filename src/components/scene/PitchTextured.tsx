'use client'

import { useRef, useMemo } from 'react'
import * as THREE from 'three'

export function PitchTextured() {
  const meshRef = useRef<THREE.Mesh>(null)

  // Create pitch texture atlas using canvas
  const pitchTexture = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 2048
    canvas.height = 1365 // Maintain 105:68 aspect ratio
    const ctx = canvas.getContext('2d')
    if (!ctx) return null

    // Base grass color with stripes
    const grassDark = '#1a4828'
    const grassLight = '#1a5030'
    
    // Draw alternating stripes
    const stripeWidth = canvas.width / 9
    for (let i = 0; i < 9; i++) {
      ctx.fillStyle = i % 2 === 0 ? grassLight : grassDark
      ctx.fillRect(i * stripeWidth, 0, stripeWidth, canvas.height)
    }

    // White lines
    ctx.strokeStyle = '#ffffff'
    ctx.fillStyle = '#ffffff'
    ctx.lineWidth = 3

    // Boundary lines
    ctx.strokeRect(0, 0, canvas.width, canvas.height)

    // Halfway line
    ctx.beginPath()
    ctx.moveTo(canvas.width / 2, 0)
    ctx.lineTo(canvas.width / 2, canvas.height)
    ctx.stroke()

    // Center circle
    const centerX = canvas.width / 2
    const centerY = canvas.height / 2
    const circleRadius = (9.15 / 105) * canvas.width
    ctx.beginPath()
    ctx.arc(centerX, centerY, circleRadius, 0, Math.PI * 2)
    ctx.stroke()

    // Center spot
    ctx.beginPath()
    ctx.arc(centerX, centerY, 3, 0, Math.PI * 2)
    ctx.fill()

    // Left penalty area
    const penaltyWidth = (16.5 / 105) * canvas.width
    const penaltyHeight = (40.32 / 68) * canvas.height
    const penaltyY = (canvas.height - penaltyHeight) / 2
    ctx.strokeRect(0, penaltyY, penaltyWidth, penaltyHeight)

    // Right penalty area
    ctx.strokeRect(canvas.width - penaltyWidth, penaltyY, penaltyWidth, penaltyHeight)

    // Left goal area
    const goalWidth = (5.5 / 105) * canvas.width
    const goalHeight = (18.32 / 68) * canvas.height
    const goalY = (canvas.height - goalHeight) / 2
    ctx.strokeRect(0, goalY, goalWidth, goalHeight)

    // Right goal area
    ctx.strokeRect(canvas.width - goalWidth, goalY, goalWidth, goalHeight)

    // Penalty spots
    const penaltySpotX = (11 / 105) * canvas.width
    ctx.beginPath()
    ctx.arc(penaltySpotX, centerY, 3, 0, Math.PI * 2)
    ctx.fill()
    ctx.beginPath()
    ctx.arc(canvas.width - penaltySpotX, centerY, 3, 0, Math.PI * 2)
    ctx.fill()

    // Create texture from canvas
    const texture = new THREE.CanvasTexture(canvas)
    texture.needsUpdate = true
    return texture
  }, [])

  if (!pitchTexture) return null

  return (
    <mesh ref={meshRef} rotation={[-Math.PI / 2, 0, 0]} receiveShadow position={[0, 0, 0]}>
      <planeGeometry args={[105, 68]} />
      <meshStandardMaterial map={pitchTexture} />
    </mesh>
  )
}
