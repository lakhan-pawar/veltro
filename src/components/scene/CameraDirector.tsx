'use client'

import { useRef, useEffect, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'

interface CameraKeyframe {
  frame: number
  cameraPos: [number, number, number] | string
  cameraTarget: [number, number, number] | string
  fov: number
  ease: 'linear' | 'easeIn' | 'easeOut' | 'easeInOut' | 'easeOutCubic'
}

interface CameraScript {
  meta: {
    matchId: string
    eventHash: string
    generatedMs: number
    model?: string
  }
  durationFrames: number
  fps: number
  keyframes: CameraKeyframe[]
  fx?: {
    slowMotionFactor?: number
    shakeIntensity?: number
  }
  fallbackPreset?: string
}

interface GoalEvent {
  id: string
  playerName: string
  minute: number
  team: 'home' | 'away'
  xG: number
  score: string
}

interface CameraDirectorProps {
  active: boolean
  goalEvent: GoalEvent | null
  onComplete: () => void
}

// Camera script cache
const cameraScriptCache = new Map<string, CameraScript>()

// Easing functions
const easing = {
  linear: (t: number) => t,
  easeIn: (t: number) => t * t,
  easeOut: (t: number) => t * (2 - t),
  easeInOut: (t: number) => (t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t),
  easeOutCubic: (t: number) => 1 - Math.pow(1 - t, 3),
}

export function CameraDirector({ active, goalEvent, onComplete }: CameraDirectorProps) {
  const { camera } = useThree()
  const [cameraScript, setCameraScript] = useState<CameraScript | null>(null)
  const currentFrame = useRef(0)
  const isPlaying = useRef(false)

  useEffect(() => {
    if (!active || !goalEvent) {
      isPlaying.current = false
      currentFrame.current = 0
      setCameraScript(null)
      return
    }

    // Generate cache key
    const scorerZone = goalEvent.team === 'home' ? 'left' : 'right'
    const goalType = goalEvent.xG < 0.1 ? 'worldie' : 'standard'
    const minuteBucket = Math.floor(goalEvent.minute / 5)
    const cacheKey = `${scorerZone}_${goalType}_${minuteBucket}`

    // Check cache first
    if (cameraScriptCache.has(cacheKey)) {
      const cachedScript = cameraScriptCache.get(cacheKey)!
      setCameraScript(cachedScript)
      isPlaying.current = true
      currentFrame.current = 0
      return
    }

    // Call Groq API to generate camera script
    const generateCameraScript = async () => {
      try {
        const response = await fetch('/api/director', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            goalEvent: {
              id: goalEvent.id,
              playerName: goalEvent.playerName,
              minute: goalEvent.minute,
              team: goalEvent.team,
              xG: goalEvent.xG,
              score: goalEvent.score,
              matchId: 'mock-match',
              playerId: goalEvent.playerName.toLowerCase().replace(/\s+/g, '-'),
              ballPath: [[0, 0, 0]],
              shot: {
                shotType: goalEvent.xG < 0.1 ? 'volley' : 'normal',
                distanceM: 20,
              },
            },
          }),
        })

        if (!response.ok) {
          throw new Error('Failed to generate camera script')
        }

        const data = await response.json()
        const script: CameraScript = data.cameraScript
        
        // Cache the script
        cameraScriptCache.set(cacheKey, script)
        
        setCameraScript(script)
        isPlaying.current = true
        currentFrame.current = 0
      } catch (error) {
        console.error('Error generating camera script:', error)
        // Fallback to default script
        const fallbackScript: CameraScript = {
          meta: {
            matchId: 'fallback',
            eventHash: 'fallback',
            generatedMs: Date.now(),
          },
          durationFrames: 180,
          fps: 60,
          keyframes: [
            { frame: 0, cameraPos: [0, 12, 28], cameraTarget: [0, 0, 0], fov: 60, ease: 'linear' },
            { frame: 90, cameraPos: [goalEvent.team === 'home' ? -40 : 40, 5, 10], cameraTarget: [goalEvent.team === 'home' ? -45 : 45, 0, 0], fov: 45, ease: 'easeOutCubic' },
            { frame: 180, cameraPos: [0, 20, 40], cameraTarget: [0, 0, 0], fov: 65, ease: 'easeInOut' },
          ],
          fx: {
            slowMotionFactor: 1.0,
            shakeIntensity: 0.1,
          },
        }
        setCameraScript(fallbackScript)
        isPlaying.current = true
        currentFrame.current = 0
      }
    }

    generateCameraScript()
  }, [active, goalEvent])

  useFrame((_, delta) => {
    if (!isPlaying.current || !cameraScript) return

    currentFrame.current += delta * (cameraScript.fps || 60)

    if (currentFrame.current >= cameraScript.durationFrames) {
      isPlaying.current = false
      onComplete()
      return
    }

    // Find current keyframe pair
    let prevKeyframe: CameraKeyframe | null = null
    let nextKeyframe: CameraKeyframe | null = null

    for (let i = 0; i < cameraScript.keyframes.length - 1; i++) {
      if (
        currentFrame.current >= cameraScript.keyframes[i].frame &&
        currentFrame.current < cameraScript.keyframes[i + 1].frame
      ) {
        prevKeyframe = cameraScript.keyframes[i]
        nextKeyframe = cameraScript.keyframes[i + 1]
        break
      }
    }

    if (!prevKeyframe || !nextKeyframe) return

    // Interpolate between keyframes
    const frameDelta = nextKeyframe.frame - prevKeyframe.frame
    const t = (currentFrame.current - prevKeyframe.frame) / frameDelta
    const easeFn = easing[nextKeyframe.ease] || easing.linear
    const easedT = easeFn(t)

    // Resolve positions (handle string targets like 'ball' or 'goal')
    const prevPos = Array.isArray(prevKeyframe.cameraPos) ? prevKeyframe.cameraPos : [0, 12, 28]
    const nextPos = Array.isArray(nextKeyframe.cameraPos) ? nextKeyframe.cameraPos : [0, 12, 28]
    const prevTarget = Array.isArray(prevKeyframe.cameraTarget) ? prevKeyframe.cameraTarget : [0, 0, 0]
    const nextTarget = Array.isArray(nextKeyframe.cameraTarget) ? nextKeyframe.cameraTarget : [0, 0, 0]

    // Interpolate position
    const pos = new THREE.Vector3(
      THREE.MathUtils.lerp(prevPos[0], nextPos[0], easedT),
      THREE.MathUtils.lerp(prevPos[1], nextPos[1], easedT),
      THREE.MathUtils.lerp(prevPos[2], nextPos[2], easedT)
    )

    // Interpolate target
    const target = new THREE.Vector3(
      THREE.MathUtils.lerp(prevTarget[0], nextTarget[0], easedT),
      THREE.MathUtils.lerp(prevTarget[1], nextTarget[1], easedT),
      THREE.MathUtils.lerp(prevTarget[2], nextTarget[2], easedT)
    )

    // Apply shake effect if specified
    if (cameraScript.fx?.shakeIntensity) {
      const shake = cameraScript.fx.shakeIntensity
      pos.x += (Math.random() - 0.5) * shake
      pos.y += (Math.random() - 0.5) * shake
      pos.z += (Math.random() - 0.5) * shake
    }

    // Update camera
    camera.position.copy(pos)
    camera.lookAt(target)

    // Update FOV
    if ('fov' in camera) {
      ;(camera as THREE.PerspectiveCamera).fov = THREE.MathUtils.lerp(
        prevKeyframe.fov,
        nextKeyframe.fov,
        easedT
      )
      ;(camera as THREE.PerspectiveCamera).updateProjectionMatrix()
    }
  })

  return null
}
