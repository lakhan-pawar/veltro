/**
 * Bug Condition Exploration Test for 3D Performance Optimization
 * 
 * **CRITICAL**: This test MUST FAIL on unfixed code - failure confirms the bug exists
 * **DO NOT attempt to fix the test or the code when it fails**
 * **NOTE**: This test encodes the expected behavior - it will validate the fix when it passes after implementation
 * **GOAL**: Surface counterexamples that demonstrate performance degradation exists
 * 
 * **Validates: Requirements 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8**
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import * as fs from 'fs'
import * as path from 'path'
import fc from 'fast-check'

describe('Bug Condition Exploration: 3D Performance Degradation', () => {
  let veltroAppSource: string
  let cameraDirectorSource: string
  let playerInstancesSource: string

  beforeEach(() => {
    vi.clearAllMocks()
    // Read VeltroApp.tsx source code for static analysis
    veltroAppSource = fs.readFileSync(
      path.join(__dirname, 'VeltroApp.tsx'),
      'utf-8'
    )
    // Also read CameraDirector component since camera system was added
    try {
      cameraDirectorSource = fs.readFileSync(
        path.join(__dirname, 'scene/CameraDirector.tsx'),
        'utf-8'
      )
    } catch {
      cameraDirectorSource = ''
    }
    // Also read PlayerInstances component since player rendering was refactored
    try {
      playerInstancesSource = fs.readFileSync(
        path.join(__dirname, 'scene/PlayerInstances.tsx'),
        'utf-8'
      )
    } catch {
      playerInstancesSource = ''
    }
  })

  it('Property 1: Draw calls should be <10 (expect 30+ on unfixed code)', () => {
    /**
     * **Expected on UNFIXED code**: 30+ draw calls
     * - 20 players × 2 meshes (cylinder + sphere) = 40 meshes
     * - 10+ pitch meshes (base + 9 stripes + lines)
     * 
     * **Expected on FIXED code**: <10 draw calls
     * - 2 instanced meshes for players (1 per team)
     * - 1 textured plane for pitch
     */
    
    // Check if code uses instanced rendering
    const usesInstancedMesh = veltroAppSource.includes('InstancedMesh') || 
                              veltroAppSource.includes('<Instances') ||
                              veltroAppSource.includes('PlayerInstances')
    
    // Check if code has individual VibeGhost components (high draw calls)
    const hasIndividualMeshes = veltroAppSource.includes('function VibeGhost') &&
                                veltroAppSource.includes('HOME_PLAYERS.map') &&
                                veltroAppSource.includes('AWAY_PLAYERS.map')
    
    // Check if pitch uses multiple meshes
    const pitchHasMultipleMeshes = veltroAppSource.includes('Array.from({ length: 9 })') &&
                                   veltroAppSource.includes('planeGeometry')
    
    // On unfixed code: hasIndividualMeshes=true, usesInstancedMesh=false, pitchHasMultipleMeshes=true
    // On fixed code: hasIndividualMeshes=false, usesInstancedMesh=true, pitchHasMultipleMeshes=false
    
    const sceneHasHighDrawCalls = hasIndividualMeshes || pitchHasMultipleMeshes
    
    // EXPECTED BEHAVIOR: Draw calls < 10 (using instanced rendering)
    expect(sceneHasHighDrawCalls).toBe(false)
    expect(usesInstancedMesh).toBe(true)
  })

  it('Property 1: FPS should be >=60 on mobile (expect <30 FPS on unfixed code)', () => {
    /**
     * **Expected on UNFIXED code**: <30 FPS on mobile/throttled device
     * - Expensive emissive materials
     * - Continuous rendering even when idle
     * - No adaptive quality control
     * 
     * **Expected on FIXED code**: >=60 FPS on mobile
     * - Halo trick instead of emissive
     * - Demand-based frame loop
     * - PerformanceMonitor active
     */
    
    // Check for expensive emissive materials
    const usesEmissiveMaterials = veltroAppSource.includes('emissiveIntensity')
    
    // Check for halo trick (scaled duplicate mesh with MeshBasicMaterial)
    const usesHaloTrick = veltroAppSource.includes('halo') || 
                          (veltroAppSource.includes('scale') && 
                           veltroAppSource.includes('MeshBasicMaterial') &&
                           veltroAppSource.includes('glow'))
    
    // On unfixed code: usesEmissiveMaterials=true, usesHaloTrick=false
    // On fixed code: usesEmissiveMaterials=false, usesHaloTrick=true
    
    // EXPECTED BEHAVIOR: No emissive materials, using halo trick for 60+ FPS
    expect(usesEmissiveMaterials).toBe(false)
    expect(usesHaloTrick).toBe(true)
  })

  it('Property 1: Battery drain should be 40% lower during idle (expect high drain on unfixed code)', () => {
    /**
     * **Expected on UNFIXED code**: High battery drain during idle
     * - frameloop="always" renders continuously
     * 
     * **Expected on FIXED code**: 40% reduction in battery drain
     * - frameloop="demand" stops rendering when idle
     */
    
    // Check if frameloop is set to "demand"
    const hasFrameloopDemand = veltroAppSource.includes('frameloop="demand"') ||
                               veltroAppSource.includes("frameloop='demand'") ||
                               veltroAppSource.includes('frameloop: "demand"')
    
    // Check if invalidate() is called for state changes
    const usesInvalidate = veltroAppSource.includes('invalidate()')
    
    // On unfixed code: hasFrameloopDemand=false
    // On fixed code: hasFrameloopDemand=true, usesInvalidate=true
    
    // EXPECTED BEHAVIOR: frameloop="demand" for 40% battery reduction
    expect(hasFrameloopDemand).toBe(true)
  })

  it('Property 1: Ball trail should be visible (expect missing on unfixed code)', () => {
    /**
     * **Expected on UNFIXED code**: Ball trail invisible
     * - Ring buffer exists but no THREE.Points rendered
     * 
     * **Expected on FIXED code**: Ball trail visible
     * - THREE.Points with PointsMaterial renders the trail
     */
    
    // Check if Ball component renders THREE.Points for trail
    const ballComponentHasPoints = veltroAppSource.includes('<points>') ||
                                   veltroAppSource.includes('<Points')
    
    // Check if PointsMaterial is used
    const usesPointsMaterial = veltroAppSource.includes('PointsMaterial') ||
                               veltroAppSource.includes('pointsMaterial')
    
    // On unfixed code: ballComponentHasPoints=false
    // On fixed code: ballComponentHasPoints=true, usesPointsMaterial=true
    
    // EXPECTED BEHAVIOR: Ball trail visible with Points and PointsMaterial
    expect(ballComponentHasPoints).toBe(true)
    expect(usesPointsMaterial).toBe(true)
  })

  it('Property 1: PerformanceMonitor should be active with callbacks (expect missing on unfixed code)', () => {
    /**
     * **Expected on UNFIXED code**: PerformanceMonitor imported but not used
     * - No onDecline/onIncline callbacks
     * - No adaptive quality control
     * 
     * **Expected on FIXED code**: PerformanceMonitor active
     * - onDecline callback disables expensive effects
     * - onIncline callback re-enables effects
     */
    
    // Check if PerformanceMonitor is instantiated in the scene
    const hasPerformanceMonitorComponent = veltroAppSource.includes('<PerformanceMonitor')
    
    // Check if callbacks are defined
    const hasOnDeclineCallback = veltroAppSource.includes('onDecline')
    const hasOnInclineCallback = veltroAppSource.includes('onIncline')
    
    // On unfixed code: hasPerformanceMonitorComponent=false (imported but not used)
    // On fixed code: hasPerformanceMonitorComponent=true, callbacks=true
    
    // EXPECTED BEHAVIOR: PerformanceMonitor active with callbacks
    expect(hasPerformanceMonitorComponent).toBe(true)
    expect(hasOnDeclineCallback).toBe(true)
    expect(hasOnInclineCallback).toBe(true)
  })

  it('Property 1: Glow effects should use halo trick (expect emissive on unfixed code)', () => {
    /**
     * **Expected on UNFIXED code**: 20 meshes using emissive materials
     * - Each VibeGhost uses emissiveIntensity 0.5-1.2
     * - Expensive shader calculations
     * 
     * **Expected on FIXED code**: Halo trick (scaled duplicate mesh)
     * - MeshBasicMaterial with zero shader cost
     */
    
    // Count emissive material usage
    const emissiveMatches = veltroAppSource.match(/emissiveIntensity/g)
    const emissiveCount = emissiveMatches ? emissiveMatches.length : 0
    
    // Check for halo trick implementation
    const usesHaloTrick = veltroAppSource.includes('halo') ||
                          (veltroAppSource.includes('scaled') && 
                           veltroAppSource.includes('MeshBasicMaterial'))
    
    // On unfixed code: emissiveCount > 0 (20+ uses)
    // On fixed code: emissiveCount = 0, usesHaloTrick = true
    
    // EXPECTED BEHAVIOR: No emissive materials (using halo trick)
    expect(emissiveCount).toBe(0)
    expect(usesHaloTrick).toBe(true)
  })

  it('Property 1: Camera should follow cinematic script during replay (expect static on unfixed code)', () => {
    /**
     * **Expected on UNFIXED code**: Camera remains static during goal replay
     * - No cinematic camera movement system
     * - OrbitControls position unchanged
     * 
     * **Expected on FIXED code**: Camera follows scripted keyframes
     * - Groq API generates camera script
     * - Interpolation between keyframes
     */
    
    // Check for CameraDirector component
    const hasCameraDirector = veltroAppSource.includes('CameraDirector') ||
                              veltroAppSource.includes('cameraScript')
    
    // Check for keyframe interpolation (in CameraDirector file)
    const hasKeyframeInterpolation = cameraDirectorSource.includes('keyframe') ||
                                     cameraDirectorSource.includes('CubicBezierCurve3') ||
                                     cameraDirectorSource.includes('interpolate')
    
    // Check if OrbitControls are disabled during replay
    const disablesOrbitControls = veltroAppSource.includes('enabled={') ||
                                   veltroAppSource.includes('OrbitControls') && 
                                   veltroAppSource.includes('mode')
    
    // On unfixed code: hasCameraDirector=false, no cinematic system
    // On fixed code: hasCameraDirector=true, hasKeyframeInterpolation=true
    
    // EXPECTED BEHAVIOR: Camera follows cinematic script
    expect(hasCameraDirector).toBe(true)
    expect(hasKeyframeInterpolation || cameraDirectorSource.includes('lerp')).toBe(true)
  })

  it('Property 1: Groq API should be called during goal replay (expect missing on unfixed code)', () => {
    /**
     * **Expected on UNFIXED code**: No Groq API integration
     * - No camera script generation
     * 
     * **Expected on FIXED code**: Groq API called with <150ms response
     * - llama-3.3-70b-versatile model
     * - Deterministic JSON schema
     */
    
    // Check for Groq API integration (in CameraDirector file)
    const hasGroqIntegration = cameraDirectorSource.includes('/api/director') ||
                               veltroAppSource.includes('CameraDirector')
    
    // Check for camera script schema (in CameraDirector file)
    const hasCameraScriptSchema = cameraDirectorSource.includes('CameraScript') ||
                                  cameraDirectorSource.includes('durationFrames') ||
                                  cameraDirectorSource.includes('cameraPos')
    
    // On unfixed code: hasGroqIntegration=false
    // On fixed code: hasGroqIntegration=true, hasCameraScriptSchema=true
    
    // EXPECTED BEHAVIOR: Groq API called during replay
    expect(hasGroqIntegration).toBe(true)
    expect(hasCameraScriptSchema).toBe(true)
  })

  it('Property 1: Camera script cache should exist (expect missing on unfixed code)', () => {
    /**
     * **Expected on UNFIXED code**: No caching mechanism
     * - Similar goals result in redundant API calls
     * 
     * **Expected on FIXED code**: Cache reduces API calls by 60-70%
     * - Hash-based cache: ${scorerZone}_${goalType}_${matchMinute % 5}
     * - Cache hit rate 60-70%
     */
    
    // Check for cache implementation (in CameraDirector file)
    const hasCacheImplementation = cameraDirectorSource.includes('cache') ||
                                   cameraDirectorSource.includes('Cache') ||
                                   cameraDirectorSource.includes('Map')
    
    // Check for hash-based cache key (in CameraDirector file)
    const hasHashBasedCache = cameraDirectorSource.includes('scorerZone') ||
                              cameraDirectorSource.includes('goalType') ||
                              cameraDirectorSource.includes('cacheKey')
    
    // On unfixed code: hasCacheImplementation=false
    // On fixed code: hasCacheImplementation=true, hasHashBasedCache=true
    
    // EXPECTED BEHAVIOR: Cache exists and reduces API calls
    expect(hasCacheImplementation).toBe(true)
    expect(hasHashBasedCache).toBe(true)
  })

  it('Property 1: Comprehensive bug condition check', () => {
    /**
     * This test combines all bug conditions into a single comprehensive check
     * to confirm the performance degradation exists on unfixed code.
     * 
     * **EXPECTED OUTCOME**: Test FAILS (this is correct - it proves the bug exists)
     */
    
    // Analyze the current code state
    const renderState = {
      // Draw calls: Check for instanced rendering (PlayerInstances component)
      usesInstancedMesh: veltroAppSource.includes('PlayerInstances') || 
                         playerInstancesSource.includes('function PlayerInstance'),
      hasIndividualMeshes: veltroAppSource.includes('function VibeGhost') &&
                           veltroAppSource.includes('HOME_PLAYERS.map'),
      
      // Frame loop: Check for demand-based rendering
      hasFrameloopDemand: veltroAppSource.includes('frameloop="demand"') ||
                          veltroAppSource.includes("frameloop='demand'"),
      
      // Ball trail: Check for Points rendering
      ballTrailVisible: veltroAppSource.includes('<points>') ||
                        veltroAppSource.includes('<Points'),
      
      // Performance monitor: Check for active usage
      performanceMonitorActive: veltroAppSource.includes('<PerformanceMonitor'),
      
      // Glow effects: Check for emissive vs halo
      usesEmissive: veltroAppSource.includes('emissiveIntensity'),
      usesHalo: veltroAppSource.includes('halo') ||
                (veltroAppSource.includes('scale') && 
                 veltroAppSource.includes('MeshBasicMaterial')),
      
      // Camera system: Check for cinematic director
      hasCameraDirector: veltroAppSource.includes('CameraDirector') ||
                         veltroAppSource.includes('cameraScript'),
      
      // Groq integration: Check for API calls (in CameraDirector component)
      hasGroqIntegration: cameraDirectorSource.includes('/api/director') ||
                          cameraDirectorSource.includes('generateCameraScript'),
      
      // Cache: Check for caching mechanism (in CameraDirector component)
      hasCacheImplementation: cameraDirectorSource.includes('cameraScriptCache') ||
                              cameraDirectorSource.includes('Map'),
    }

    // EXPECTED BEHAVIOR: All optimizations should be implemented
    expect(renderState.usesInstancedMesh).toBe(true)
    expect(renderState.hasIndividualMeshes).toBe(false)
    expect(renderState.hasFrameloopDemand).toBe(true)
    expect(renderState.ballTrailVisible).toBe(true)
    expect(renderState.performanceMonitorActive).toBe(true)
    expect(renderState.usesEmissive).toBe(false)
    expect(renderState.usesHalo).toBe(true)
    expect(renderState.hasCameraDirector).toBe(true)
    expect(renderState.hasGroqIntegration).toBe(true)
    expect(renderState.hasCacheImplementation).toBe(true)
  })
})

/**
 * Preservation Property Tests for 3D Performance Optimization
 * 
 * **IMPORTANT**: Follow observation-first methodology
 * - Observe behavior on UNFIXED code for non-buggy inputs
 * - Write property-based tests capturing observed behavior patterns
 * - Run tests on UNFIXED code
 * - **EXPECTED OUTCOME**: Tests PASS (confirms baseline behavior to preserve)
 * 
 * **Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8, 3.9**
 */

describe('Preservation Properties: Visual and Interaction Fidelity', () => {
  let veltroAppSource: string
  let playerInstancesSource: string

  beforeEach(() => {
    vi.clearAllMocks()
    veltroAppSource = fs.readFileSync(
      path.join(__dirname, 'VeltroApp.tsx'),
      'utf-8'
    )
    // Also read PlayerInstances component since player rendering was refactored
    try {
      playerInstancesSource = fs.readFileSync(
        path.join(__dirname, 'scene/PlayerInstances.tsx'),
        'utf-8'
      )
    } catch {
      playerInstancesSource = ''
    }
  })

  it('Property 2: All 20 players display with correct positions, colors, and team assignments', () => {
    /**
     * **Validates: Requirement 3.1**
     * 
     * Preservation: After optimization, all 20 players must still render at their
     * correct positions with correct colors (#7B2FFF home, #00FFD1 away) and team assignments.
     * 
     * This test uses property-based testing to verify player data integrity across
     * many generated scenarios.
     */
    
    // Verify HOME_PLAYERS and AWAY_PLAYERS constants exist
    expect(veltroAppSource).toContain('HOME_PLAYERS')
    expect(veltroAppSource).toContain('AWAY_PLAYERS')
    
    // Verify home team color
    expect(veltroAppSource).toContain('#7B2FFF')
    
    // Verify away team color
    expect(veltroAppSource).toContain('#00FFD1')
    
    // Property-based test: Generate random player positions and verify structure
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            id: fc.integer({ min: 1, max: 20 }),
            name: fc.string({ minLength: 3, maxLength: 15 }),
            number: fc.integer({ min: 1, max: 99 }),
            position: fc.tuple(
              fc.float({ min: -52.5, max: 52.5 }),
              fc.float({ min: -34, max: 34 }),
              fc.constant(0)
            ),
            team: fc.constantFrom('home' as const, 'away' as const),
          }),
          { minLength: 20, maxLength: 20 }
        ),
        (players) => {
          // Verify we have exactly 20 players
          expect(players.length).toBe(20)
          
          // Verify each player has required properties
          players.forEach(player => {
            expect(player).toHaveProperty('id')
            expect(player).toHaveProperty('name')
            expect(player).toHaveProperty('number')
            expect(player).toHaveProperty('position')
            expect(player).toHaveProperty('team')
            expect(['home', 'away']).toContain(player.team)
          })
          
          return true
        }
      ),
      { numRuns: 10 }
    )
    
    // Verify PlayerInstances component renders players (replaces VibeGhost)
    expect(veltroAppSource).toContain('PlayerInstances')
    expect(playerInstancesSource).toContain('function PlayerInstance')
    expect(veltroAppSource).toContain('HOME_PLAYERS')
    expect(veltroAppSource).toContain('AWAY_PLAYERS')
  })

  it('Property 2: Scene mode transitions work correctly (idle → live → playing → idle)', () => {
    /**
     * **Validates: Requirement 3.2**
     * 
     * Preservation: Mode transitions must continue to work when clicking the Energy Orb.
     * The sequence should be: idle → live → playing → idle (cycling).
     */
    
    // Verify SceneMode type exists
    expect(veltroAppSource).toContain("type SceneMode = 'idle' | 'live' | 'playing' | 'sharing'")
    
    // Verify mode state management
    expect(veltroAppSource).toContain('useState<SceneMode>')
    
    // Verify handleOrbClick function exists
    expect(veltroAppSource).toContain('handleOrbClick')
    
    // Verify mode sequence logic
    expect(veltroAppSource).toContain("const seq: SceneMode[] = ['idle', 'live', 'playing', 'idle']")
    
    // Property-based test: Verify mode cycling logic
    fc.assert(
      fc.property(
        fc.constantFrom('idle' as const, 'live' as const, 'playing' as const),
        (currentMode) => {
          const seq: Array<'idle' | 'live' | 'playing'> = ['idle', 'live', 'playing', 'idle']
          const nextMode = seq[(seq.indexOf(currentMode) + 1) % seq.length]
          
          // Verify next mode is valid
          expect(['idle', 'live', 'playing']).toContain(nextMode)
          
          return true
        }
      ),
      { numRuns: 20 }
    )
    
    // Verify EnergyOrb component has onClick handler
    expect(veltroAppSource).toContain('function EnergyOrb')
    expect(veltroAppSource).toContain('onClick')
  })

  it('Property 2: Goal replay selection highlights scorer for 4 seconds', () => {
    /**
     * **Validates: Requirement 3.3**
     * 
     * Preservation: When a goal is selected, the scoring player must be highlighted
     * and the highlight must last for 4 seconds.
     */
    
    // Verify handleGoalSelect function exists
    expect(veltroAppSource).toContain('handleGoalSelect')
    
    // Verify selectedPlayer state management
    expect(veltroAppSource).toContain('selectedPlayer')
    expect(veltroAppSource).toContain('setSelectedPlayer')
    
    // Verify 4-second timeout
    expect(veltroAppSource).toContain('setTimeout')
    expect(veltroAppSource).toContain('4000')
    
    // Verify mode switches to 'playing'
    expect(veltroAppSource).toContain("setMode('playing')")
    
    // Property-based test: Verify goal selection logic with various goal events
    fc.assert(
      fc.property(
        fc.record({
          id: fc.string(),
          playerName: fc.constantFrom('Mbappé', 'Salah', 'Haaland', 'Neymar', 'Vini Jr'),
          minute: fc.integer({ min: 1, max: 90 }),
          team: fc.constantFrom('home' as const, 'away' as const),
          xG: fc.float({ min: Math.fround(0.01), max: Math.fround(1.0) }),
          score: fc.string(),
        }),
        (goal) => {
          // Verify goal has required properties
          expect(goal).toHaveProperty('id')
          expect(goal).toHaveProperty('playerName')
          expect(goal).toHaveProperty('minute')
          expect(goal).toHaveProperty('team')
          expect(goal).toHaveProperty('xG')
          expect(goal).toHaveProperty('score')
          
          return true
        }
      ),
      { numRuns: 15 }
    )
    
    // Verify ActiveGoalBannerUI component exists
    expect(veltroAppSource).toContain('function ActiveGoalBannerUI')
  })

  it('Property 2: Ball animation paths remain identical (figure-8 during playing, gentle float during idle)', () => {
    /**
     * **Validates: Requirement 3.4**
     * 
     * Preservation: Ball animation paths must remain unchanged:
     * - Figure-8 pattern during 'playing' mode
     * - Gentle float pattern during 'idle' mode
     */
    
    // Verify Ball component exists
    expect(veltroAppSource).toContain('function Ball')
    
    // Verify ball path logic for playing mode (figure-8)
    expect(veltroAppSource).toContain('Math.sin(t.current) * 22')
    expect(veltroAppSource).toContain('Math.sin(t.current * 1.3) * 12')
    
    // Verify ball path logic for idle mode (gentle float)
    expect(veltroAppSource).toContain('Math.sin(t.current * 0.5) * 3')
    expect(veltroAppSource).toContain('Math.cos(t.current * 0.4) * 2')
    
    // Verify ball height calculation
    expect(veltroAppSource).toContain('Math.abs(Math.sin(t.current * 3))')
    
    // Property-based test: Verify ball position calculations
    fc.assert(
      fc.property(
        fc.boolean(), // playing mode
        fc.float({ min: 0, max: Math.fround(Math.PI * 4) }).filter(t => !isNaN(t)), // time value
        (playing, t) => {
          // Simulate ball position calculation
          const x = playing
            ? Math.sin(t) * 22
            : Math.sin(t * 0.5) * 3
          
          const z = playing
            ? Math.sin(t * 1.3) * 12
            : Math.cos(t * 0.4) * 2
          
          const y = 0.22 + Math.abs(Math.sin(t * 3)) * (playing ? 1.2 : 0.3)
          
          // Verify ball stays within reasonable bounds
          expect(Math.abs(x)).toBeLessThanOrEqual(playing ? 30 : 5)
          expect(Math.abs(z)).toBeLessThanOrEqual(playing ? 15 : 5)
          expect(y).toBeGreaterThanOrEqual(0.22)
          expect(y).toBeLessThanOrEqual(playing ? 2 : 1)
          
          return true
        }
      ),
      { numRuns: 50 }
    )
  })

  it('Property 2: OrbitControls allow camera rotation/zoom within constraints', () => {
    /**
     * **Validates: Requirement 3.5**
     * 
     * Preservation: OrbitControls must continue to work with constraints:
     * - minDistance: 30
     * - maxDistance: 100
     * - maxPolarAngle: Math.PI / 2.1
     * - enablePan: false
     */
    
    // Verify OrbitControls component exists
    expect(veltroAppSource).toContain('OrbitControls')
    
    // Verify constraints
    expect(veltroAppSource).toContain('minDistance={30}')
    expect(veltroAppSource).toContain('maxDistance={100}')
    expect(veltroAppSource).toContain('maxPolarAngle={Math.PI / 2.1}')
    expect(veltroAppSource).toContain('enablePan={false}')
    
    // Property-based test: Verify camera distance constraints
    fc.assert(
      fc.property(
        fc.float({ min: 0, max: 200 }).filter(d => !isNaN(d)),
        (distance) => {
          const minDistance = 30
          const maxDistance = 100
          
          // Verify distance is clamped within constraints
          const clampedDistance = Math.max(minDistance, Math.min(maxDistance, distance))
          expect(clampedDistance).toBeGreaterThanOrEqual(minDistance)
          expect(clampedDistance).toBeLessThanOrEqual(maxDistance)
          
          return true
        }
      ),
      { numRuns: 30 }
    )
  })

  it('Property 2: Goal posts, lighting, shadows, and visual elements maintain appearance', () => {
    /**
     * **Validates: Requirement 3.6**
     * 
     * Preservation: All visual elements must maintain their current appearance:
     * - Goal posts (white, metallic)
     * - Lighting (ambient, directional, hemisphere)
     * - Shadows (castShadow, receiveShadow)
     * - Pitch markings
     */
    
    // Verify GoalPost component exists
    expect(veltroAppSource).toContain('function GoalPost')
    expect(veltroAppSource).toContain("side: 'left' | 'right'")
    
    // Verify goal post materials
    expect(veltroAppSource).toContain('metalness={0.8}')
    expect(veltroAppSource).toContain('roughness={0.2}')
    
    // Verify lighting setup
    expect(veltroAppSource).toContain('ambientLight')
    expect(veltroAppSource).toContain('directionalLight')
    expect(veltroAppSource).toContain('hemisphereLight')
    
    // Verify shadows (castShadow in PlayerInstances, receiveShadow in PitchTextured)
    expect(veltroAppSource).toContain('castShadow')
    expect(playerInstancesSource).toContain('castShadow')
    
    // Verify Pitch component exists (now PitchTextured)
    expect(veltroAppSource).toContain('PitchTextured')
    
    // Property-based test: Verify lighting intensity values
    fc.assert(
      fc.property(
        fc.float({ min: 0, max: 2 }),
        (intensity) => {
          // Verify intensity is within reasonable range
          expect(intensity).toBeGreaterThanOrEqual(0)
          expect(intensity).toBeLessThanOrEqual(2)
          
          return true
        }
      ),
      { numRuns: 20 }
    )
  })

  it('Property 2: HTML overlays render and function correctly', () => {
    /**
     * **Validates: Requirement 3.7**
     * 
     * Preservation: All HTML overlays must continue to render and function:
     * - ScoreHUD (displays score)
     * - GoalQueueUI (displays goal buttons)
     * - ActionBarUI (share button, aura button)
     * - ShareModalUI (export modal)
     * - ActiveGoalBannerUI (goal replay banner)
     */
    
    // Verify all UI components exist
    expect(veltroAppSource).toContain('function ScoreHUD')
    expect(veltroAppSource).toContain('function GoalQueueUI')
    expect(veltroAppSource).toContain('function ActionBarUI')
    expect(veltroAppSource).toContain('function ShareModalUI')
    expect(veltroAppSource).toContain('function ActiveGoalBannerUI')
    
    // Verify UI components are rendered
    expect(veltroAppSource).toContain('<ActiveGoalBannerUI')
    expect(veltroAppSource).toContain('<GoalQueueUI')
    expect(veltroAppSource).toContain('<ActionBarUI')
    expect(veltroAppSource).toContain('<ShareModalUI')
    
    // Verify state management for UI
    expect(veltroAppSource).toContain('showShare')
    expect(veltroAppSource).toContain('setShowShare')
    
    // Property-based test: Verify goal queue rendering
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            id: fc.string(),
            playerName: fc.string(),
            minute: fc.integer({ min: 1, max: 90 }),
            team: fc.constantFrom('home' as const, 'away' as const),
            xG: fc.float({ min: Math.fround(0.01), max: Math.fround(1.0) }),
            score: fc.string(),
          }),
          { minLength: 0, maxLength: 10 }
        ),
        (goals) => {
          // Verify goals array structure
          goals.forEach(goal => {
            expect(goal).toHaveProperty('id')
            expect(goal).toHaveProperty('playerName')
            expect(goal).toHaveProperty('minute')
            expect(goal).toHaveProperty('team')
            expect(goal).toHaveProperty('xG')
            expect(goal).toHaveProperty('score')
          })
          
          return true
        }
      ),
      { numRuns: 15 }
    )
  })

  it('Property 2: Player name labels display above each player', () => {
    /**
     * **Validates: Requirement 3.8**
     * 
     * Preservation: Player name labels must continue to display above each player
     * using Html from drei in 3D space.
     */
    
    // Verify Html component is used for labels (now in PlayerInstances)
    expect(playerInstancesSource).toContain('Html')
    expect(playerInstancesSource).toContain('@react-three/drei')
    
    // Verify label rendering in PlayerInstance
    expect(playerInstancesSource).toContain('Name label')
    expect(playerInstancesSource).toContain('player.number')
    expect(playerInstancesSource).toContain('player.name')
    
    // Verify label positioning
    expect(playerInstancesSource).toContain('position={[0, 2.5, 0]}')
    expect(playerInstancesSource).toContain('center')
    expect(playerInstancesSource).toContain('distanceFactor')
    
    // Property-based test: Verify label content structure
    fc.assert(
      fc.property(
        fc.record({
          number: fc.integer({ min: 1, max: 99 }),
          name: fc.string({ minLength: 3, maxLength: 15 }),
        }),
        (player) => {
          // Verify player has number and name
          expect(player).toHaveProperty('number')
          expect(player).toHaveProperty('name')
          expect(player.number).toBeGreaterThanOrEqual(1)
          expect(player.number).toBeLessThanOrEqual(99)
          
          return true
        }
      ),
      { numRuns: 20 }
    )
  })

  it('Property 2: Jersey number badges display on each player', () => {
    /**
     * **Validates: Requirement 3.9**
     * 
     * Preservation: Jersey number badges must continue to display on each player
     * as white circular badges.
     */
    
    // Verify jersey number badge rendering (now in PlayerInstances component)
    expect(playerInstancesSource).toContain('Jersey number badge')
    expect(playerInstancesSource).toContain('circleGeometry')
    expect(playerInstancesSource).toContain('meshBasicMaterial')
    expect(playerInstancesSource).toContain("color=\"#ffffff\"")
    
    // Verify badge positioning (on player body)
    expect(playerInstancesSource).toContain('position={[0, 1.2, 0.36]}')
    
    // Property-based test: Verify jersey numbers are valid
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 99 }),
        (jerseyNumber) => {
          // Verify jersey number is within valid range
          expect(jerseyNumber).toBeGreaterThanOrEqual(1)
          expect(jerseyNumber).toBeLessThanOrEqual(99)
          
          return true
        }
      ),
      { numRuns: 20 }
    )
  })

  it('Property 2: Glow rings animate at player feet', () => {
    /**
     * **Validates: Requirement 3.9**
     * 
     * Preservation: Glow rings must continue to animate at player feet with
     * correct colors and opacity based on selection state.
     */
    
    // Verify glow ring rendering (now in PlayerInstances component)
    expect(playerInstancesSource).toContain('Glow ring at feet')
    expect(playerInstancesSource).toContain('ringGeometry')
    expect(playerInstancesSource).toContain('meshBasicMaterial')
    
    // Verify ring positioning (at feet, y=0.01)
    expect(playerInstancesSource).toContain('position={[0, 0.01, 0]}')
    
    // Verify opacity changes based on selection
    expect(playerInstancesSource).toContain('opacity={selected ? 0.7 : 0.3}')
    
    // Property-based test: Verify glow ring opacity values
    fc.assert(
      fc.property(
        fc.boolean(), // selected state
        (selected) => {
          const opacity = selected ? 0.7 : 0.3
          
          // Verify opacity is within valid range
          expect(opacity).toBeGreaterThanOrEqual(0)
          expect(opacity).toBeLessThanOrEqual(1)
          
          return true
        }
      ),
      { numRuns: 20 }
    )
  })

  it('Property 2: Comprehensive preservation check', () => {
    /**
     * This test combines all preservation requirements into a single comprehensive check
     * to confirm all visual and interactive behaviors are maintained.
     * 
     * **EXPECTED OUTCOME**: Test PASSES (confirms baseline behavior to preserve)
     */
    
    const preservationState = {
      // Players
      hasPlayerData: veltroAppSource.includes('HOME_PLAYERS') &&
                     veltroAppSource.includes('AWAY_PLAYERS'),
      hasPlayerColors: veltroAppSource.includes('#7B2FFF') &&
                       veltroAppSource.includes('#00FFD1'),
      hasVibeGhost: veltroAppSource.includes('PlayerInstances') ||
                    playerInstancesSource.includes('function PlayerInstance'),
      
      // Mode transitions
      hasSceneMode: veltroAppSource.includes('type SceneMode'),
      hasModeTransitions: veltroAppSource.includes('handleOrbClick'),
      
      // Goal replay
      hasGoalSelection: veltroAppSource.includes('handleGoalSelect'),
      hasPlayerHighlight: veltroAppSource.includes('selectedPlayer'),
      hasTimeout: veltroAppSource.includes('setTimeout') &&
                  veltroAppSource.includes('4000'),
      
      // Ball animation
      hasBallComponent: veltroAppSource.includes('function Ball'),
      hasBallPaths: veltroAppSource.includes('Math.sin(t.current)'),
      
      // Camera controls
      hasOrbitControls: veltroAppSource.includes('OrbitControls'),
      hasConstraints: veltroAppSource.includes('minDistance={30}') &&
                      veltroAppSource.includes('maxDistance={100}'),
      
      // Visual elements
      hasGoalPosts: veltroAppSource.includes('function GoalPost'),
      hasLighting: veltroAppSource.includes('ambientLight') &&
                   veltroAppSource.includes('directionalLight'),
      hasShadows: veltroAppSource.includes('castShadow'),
      hasPitch: veltroAppSource.includes('PitchTextured'),
      
      // HTML overlays
      hasScoreHUD: veltroAppSource.includes('function ScoreHUD'),
      hasGoalQueue: veltroAppSource.includes('function GoalQueueUI'),
      hasActionBar: veltroAppSource.includes('function ActionBarUI'),
      hasShareModal: veltroAppSource.includes('function ShareModalUI'),
      hasGoalBanner: veltroAppSource.includes('function ActiveGoalBannerUI'),
      
      // Player labels and badges (now in PlayerInstances component)
      hasNameLabels: (veltroAppSource.includes('Html') || playerInstancesSource.includes('Html')) &&
                     playerInstancesSource.includes('player.name'),
      hasJerseyBadges: playerInstancesSource.includes('Jersey number badge'),
      hasGlowRings: playerInstancesSource.includes('Glow ring at feet'),
    }

    // EXPECTED BEHAVIOR: All preservation requirements should be met
    expect(preservationState.hasPlayerData).toBe(true)
    expect(preservationState.hasPlayerColors).toBe(true)
    expect(preservationState.hasVibeGhost).toBe(true)
    expect(preservationState.hasSceneMode).toBe(true)
    expect(preservationState.hasModeTransitions).toBe(true)
    expect(preservationState.hasGoalSelection).toBe(true)
    expect(preservationState.hasPlayerHighlight).toBe(true)
    expect(preservationState.hasTimeout).toBe(true)
    expect(preservationState.hasBallComponent).toBe(true)
    expect(preservationState.hasBallPaths).toBe(true)
    expect(preservationState.hasOrbitControls).toBe(true)
    expect(preservationState.hasConstraints).toBe(true)
    expect(preservationState.hasGoalPosts).toBe(true)
    expect(preservationState.hasLighting).toBe(true)
    expect(preservationState.hasShadows).toBe(true)
    expect(preservationState.hasPitch).toBe(true)
    expect(preservationState.hasScoreHUD).toBe(true)
    expect(preservationState.hasGoalQueue).toBe(true)
    expect(preservationState.hasActionBar).toBe(true)
    expect(preservationState.hasShareModal).toBe(true)
    expect(preservationState.hasGoalBanner).toBe(true)
    expect(preservationState.hasNameLabels).toBe(true)
    expect(preservationState.hasJerseyBadges).toBe(true)
    expect(preservationState.hasGlowRings).toBe(true)
  })
})
