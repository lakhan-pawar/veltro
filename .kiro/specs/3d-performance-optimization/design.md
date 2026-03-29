# 3D Performance Optimization Bugfix Design

## Overview

The Veltro 3D soccer app suffers from severe performance degradation on mobile devices due to inefficient rendering patterns in `VeltroApp.tsx`. The current implementation creates excessive draw calls (30+), uses expensive emissive materials for glow effects, continuously renders even when idle, and has a non-functional ball trail system. This fix will optimize rendering to achieve 60 FPS on mobile devices by implementing instanced rendering, texture atlasing, demand-based frame loops, and efficient glow effects using the halo trick.

The fix targets the rendering pipeline while preserving all existing visual appearance, user interactions, and game logic. The optimization strategy focuses on reducing GPU overhead through batching, eliminating unnecessary shader calculations, and implementing adaptive quality controls.

## Glossary

- **Bug_Condition (C)**: The condition that triggers performance degradation - when rendering the 3D scene with individual meshes, continuous frame loops, and expensive materials
- **Property (P)**: The desired behavior - achieving 60 FPS on mobile with <10 draw calls and 40% reduced battery consumption during idle
- **Preservation**: Existing visual appearance, user interactions, and game logic that must remain unchanged by the optimization
- **VibeGhost**: The player representation component in `VeltroApp.tsx` that renders individual cylinder+sphere meshes for each of 20 players
- **Draw Call**: A GPU command to render a mesh - reducing draw calls is critical for mobile performance
- **Instanced Rendering**: A technique to render multiple copies of the same geometry in a single draw call using `InstancedMesh`
- **Halo Trick**: A performance optimization that creates glow effects using a scaled duplicate mesh with `MeshBasicMaterial` instead of expensive emissive materials
- **frameloop**: React Three Fiber's rendering mode - "always" renders every frame, "demand" only renders when needed
- **Texture Atlas**: A single texture containing multiple graphics (pitch markings) to reduce draw calls
- **Groq Real-Time Director**: An AI-powered system that generates cinematic camera scripts for goal replays using Groq's llama-3.3-70b-versatile model with sub-150ms response times
- **Camera Script**: A JSON structure containing keyframes, camera positions, targets, FOV, easing functions, and effects (slow-motion, shake) for cinematic replay
- **Keyframe Interpolation**: The process of smoothly transitioning camera position/target between keyframes using CubicBezierCurve3
- **Camera Script Cache**: A hash-based cache that stores Groq responses by {scorerZone, goalType, matchMinute % 5} to reduce API calls by 60-70%

## Bug Details

### Bug Condition

The performance bug manifests when the 3D scene is rendered on mobile devices with the current inefficient rendering architecture. The `VeltroApp.tsx` component creates individual meshes for each player (20 draw calls), multiple meshes for pitch elements (10+ draw calls), uses expensive emissive materials for glow effects, and continuously renders even during idle states.

**Formal Specification:**
```
FUNCTION isBugCondition(renderState)
  INPUT: renderState of type SceneRenderState
  OUTPUT: boolean
  
  RETURN (renderState.playerMeshCount == 20 AND renderState.individualMeshes == true)
         OR (renderState.pitchMeshCount > 10 AND renderState.textureAtlas == false)
         OR (renderState.frameloop == "always" AND renderState.mode == "idle")
         OR (renderState.glowMethod == "emissive" AND renderState.emissiveIntensity > 0.5)
         OR (renderState.ballTrailVisible == false AND renderState.ballTrailBuffer.length > 0)
         OR (renderState.performanceMonitorActive == false AND renderState.fps < 50)
         OR (renderState.cameraMode == "static" AND renderState.mode == "playing")
         OR (renderState.groqCacheEnabled == false AND renderState.similarGoalCount > 1)
END FUNCTION
```

### Examples

- **Individual Player Meshes**: Rendering 20 VibeGhost components creates 40 meshes (20 cylinders + 20 spheres) resulting in 40 draw calls instead of using 2 InstancedMesh instances (one per team)
- **Pitch Fragmentation**: The Pitch component creates 1 base grass mesh + 9 stripe meshes + multiple line meshes + circle segments = 10+ draw calls instead of 1 textured plane
- **Idle Rendering**: When mode="idle" with no user interaction, the Canvas continues rendering at 60 FPS draining battery instead of using frameloop="demand"
- **Expensive Glow**: Each VibeGhost uses `emissiveIntensity={0.5-1.2}` requiring expensive shader calculations instead of the halo trick with zero shader cost
- **Invisible Trail**: The Ball component updates a ring buffer of 24 positions but never renders THREE.Points making the trail invisible
- **No Adaptation**: PerformanceMonitor is imported but never used, so when FPS drops below 50 on low-end devices, no quality adjustments occur
- **Static Camera**: During goal replays (mode="playing"), the camera remains at the user's current OrbitControls position instead of generating cinematic movements
- **No Camera Script Generation**: The system does not call Groq API to generate camera scripts with keyframes, easing, and effects for dramatic goal replays
- **No Camera Script Caching**: Similar goals (same scorer zone, goal type, match minute) result in redundant Groq API calls instead of using cached scripts

## Expected Behavior

### Preservation Requirements

**Unchanged Behaviors:**
- All 20 players must continue to display with correct positions, colors (home=#7B2FFF, away=#00FFD1), and team assignments
- Scene mode transitions (idle → live → playing → idle) must continue to work when clicking the Energy Orb
- Goal replay selection must continue to highlight the scoring player for 4 seconds
- Ball animation paths must remain identical (figure-8 during playing, gentle float during idle)
- OrbitControls must continue to allow camera rotation and zoom within constraints (minDistance=30, maxDistance=100)
- Goal posts, lighting, shadows, and all visual elements must maintain their current appearance
- HTML overlays (ScoreHUD, GoalQueueUI, ActionBarUI, ShareModalUI) must continue to render and function correctly
- Player name labels (Html from drei) must continue to display above each player
- Jersey number badges must continue to display on each player
- Glow rings at player feet must continue to animate and display

**Scope:**
All visual output, user interactions, and game logic that do NOT involve the internal rendering implementation should be completely unaffected by this optimization. This includes:
- Mouse/touch interactions with the Energy Orb and goal queue buttons
- Camera controls via OrbitControls
- State management for mode, activeGoal, selectedPlayer, showShare
- Callback functions (handleOrbClick, handleGoalSelect, onShare)
- HTML overlay positioning and styling
- Animation timing and easing functions

## Hypothesized Root Cause

Based on the bug description and code analysis, the performance issues stem from:

1. **Naive Mesh Architecture**: The VibeGhost component is instantiated 20 times, each creating 2 meshes (cylinder body + sphere head) = 40 meshes total. React Three Fiber renders each as a separate draw call. The correct approach is to use `InstancedMesh` with 2 instances (home team, away team) reducing 40 draw calls to 2.

2. **Pitch Fragmentation**: The Pitch component creates the base grass, then maps over 9 stripes creating individual meshes, then creates multiple line meshes for boundaries, halfway line, penalty areas, and circle segments. This results in 10+ draw calls. The correct approach is to bake all pitch markings into a single texture atlas and render as one PlaneGeometry.

3. **Continuous Rendering**: The Canvas component defaults to `frameloop="always"` which renders every frame even when nothing is changing. During idle mode, this wastes GPU cycles and drains battery. The correct approach is to use `frameloop="demand"` and call `invalidate()` only when state changes.

4. **Expensive Emissive Materials**: Each VibeGhost uses `MeshStandardMaterial` with `emissive` and `emissiveIntensity` properties. These require expensive shader calculations for every pixel. The correct approach is the "halo trick": render a scaled duplicate mesh with `MeshBasicMaterial` (zero shader cost) behind the main mesh.

5. **Ball Trail Not Rendered**: The Ball component correctly maintains a ring buffer of 24 positions in `posBuffer.current` and updates it in `useFrame`, but never creates a `<points>` element with `PointsMaterial` to actually render the trail. The buffer exists but is invisible.

6. **Unused Performance Monitor**: The component imports `PerformanceMonitor` from drei but never instantiates it in the scene. When FPS drops below 50 on low-end devices, there's no mechanism to disable expensive effects or reduce quality.

7. **Static Camera During Replays**: When a goal replay is selected (mode="playing"), the camera remains at the user's current OrbitControls position. There's no cinematic camera movement system to create dramatic angles, follow the ball, or generate engaging replay experiences.

8. **No Groq Integration**: The system does not integrate with Groq API to generate camera scripts. The correct approach is to treat Groq as a deterministic JSON compiler: send a strict schema and precise prompt to llama-3.3-70b-versatile, receive a camera script with keyframes in sub-150ms, then interpolate in the useFrame hook.

9. **Missing Camera Script Cache**: Without caching, similar goals (e.g., left-footer from top of box in 60th minute vs 65th minute) would result in redundant Groq API calls. The correct approach is to cache responses by hash of {scorerZone, goalType, matchMinute % 5} to reduce API volume by 60-70%.

## Correctness Properties

Property 1: Bug Condition - Performance Optimization and Cinematic Camera

_For any_ rendering state where the bug condition holds (isBugCondition returns true), the fixed rendering system SHALL achieve 60 FPS on mobile devices with fewer than 10 draw calls, reduce battery consumption by 40% during idle states, make the ball trail visible, dynamically adapt quality when FPS drops below 50, generate cinematic camera scripts via Groq in under 150ms, and cache similar camera scripts to reduce API calls by 60-70%.

**Validates: Requirements 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8, 2.9, 2.10**

Property 2: Preservation - Visual and Interaction Fidelity

_For any_ visual element, user interaction, or game logic that does NOT involve the internal rendering implementation or cinematic camera system (isBugCondition returns false for that aspect), the fixed code SHALL produce exactly the same observable behavior as the original code, preserving all player positions, colors, animations, manual camera controls during non-replay modes, HTML overlays, and state management.

**Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8, 3.9**

## Fix Implementation

### Changes Required

Assuming our root cause analysis is correct:

**File**: `src/components/VeltroApp.tsx`

**Function**: Multiple components (VibeGhost, Pitch, Ball, Scene, VeltroApp)

**Specific Changes**:

1. **Replace Individual Player Meshes with Instanced Rendering**:
   - Remove the `VibeGhost` component that creates individual meshes
   - Create a new `PlayerInstances` component using `<Instances>` from drei
   - Use `<Instance>` for each player with position and color attributes
   - Reduce 40 draw calls (20 cylinders + 20 spheres) to 2 draw calls (1 per team)
   - Maintain all existing visual properties (colors, positions, animations, labels)

2. **Replace Pitch Meshes with Texture Atlas**:
   - Create a single texture atlas containing all pitch markings (lines, circles, penalty areas)
   - Replace the current Pitch component's multiple meshes with a single `<mesh>` using `PlaneGeometry`
   - Apply the texture atlas using `MeshBasicMaterial` with the texture
   - Reduce 10+ draw calls to 1 draw call
   - Maintain exact visual appearance of pitch markings

3. **Implement Demand-Based Frame Loop**:
   - Add `frameloop="demand"` prop to the `<Canvas>` component
   - Import `useThree` hook and call `invalidate()` when state changes (mode, activeGoal, selectedPlayer)
   - Ensure animations continue to work by calling `invalidate()` in `useFrame` when needed
   - Reduce battery consumption by 40% during idle states

4. **Replace Emissive Materials with Halo Trick**:
   - In the instanced player rendering, remove `emissive` and `emissiveIntensity` properties
   - Add a second scaled mesh behind each player using `MeshBasicMaterial` with the glow color
   - Scale the halo mesh by 1.1x to create the glow effect
   - Eliminate expensive shader calculations while maintaining visual appearance

5. **Make Ball Trail Visible**:
   - In the Ball component, add a `<points>` element after the ball mesh
   - Create a `BufferGeometry` and set the position attribute from `posBuffer.current`
   - Use `PointsMaterial` with size=0.15, color matching the ball, opacity=0.6
   - Update the geometry in `useFrame` when the buffer changes
   - Make the existing trail buffer visible

6. **Activate Performance Monitor**:
   - Add `<PerformanceMonitor>` component inside the Canvas
   - Implement `onDecline` callback to disable expensive effects (reduce instance count, disable trails)
   - Implement `onIncline` callback to re-enable effects when performance improves
   - Set threshold to 50 FPS for mobile optimization
   - Ensure adaptive quality control on low-end devices

7. **Preserve All Existing Functionality**:
   - Keep all state management (mode, activeGoal, selectedPlayer, showShare, goals)
   - Keep all callback functions (handleOrbClick, handleGoalSelect)
   - Keep all HTML overlays (ActiveGoalBannerUI, GoalQueueUI, ActionBarUI, ShareModalUI)
   - Keep all animation logic (ball paths, player bobbing, orb pulsing)
   - Keep OrbitControls with existing constraints (but disable during cinematic replays)
   - Keep lighting setup (ambientLight, directionalLight, hemisphereLight)

8. **Implement Groq Real-Time Director System**:
   - Create a new `CameraDirector` component that manages cinematic camera scripts
   - When mode switches to "playing", call Groq API with deterministic JSON schema
   - Use llama-3.3-70b-versatile model for sub-150ms response times
   - Prompt structure (under 200 tokens): "You are a cinematic football director. Given ball coordinates and a goal event, output a Three.js camera script as JSON matching this schema exactly: [schema]. Rules: Start wide (y=12, z=20). Follow the ball. On goal: dramatic close-up (y=2, z=3 behind ball), then pull back wide. Max 6 keyframes. No prose. Input: [raw event JSON]"
   - Camera Script JSON schema:
     ```typescript
     interface CameraScript {
       duration_frames: number
       keyframes: Array<{
         frame: number
         camera_pos: [number, number, number]
         camera_target: [number, number, number]
         fov: number
         ease: 'linear' | 'easeIn' | 'easeOut' | 'easeInOut'
       }>
       fx?: {
         slow_motion_start?: number
         slow_motion_factor?: number
         shake_intensity?: number
       }
     }
     ```
   - Implement keyframe interpolation using THREE.CubicBezierCurve3 in useFrame hook
   - Disable OrbitControls during cinematic replay (mode="playing")
   - Re-enable OrbitControls when replay ends

9. **Implement Camera Script Caching**:
   - Create a cache Map with hash keys: `${scorerZone}_${goalType}_${Math.floor(matchMinute / 5)}`
   - Before calling Groq API, check if cache has a script for this hash
   - If cache hit, use cached script immediately (zero API call)
   - If cache miss, call Groq API and store result in cache
   - Expected cache hit rate: 60-70% reduction in API calls
   - Cache should persist for the session (use React state or context)

10. **Integrate Camera Director with Scene**:
   - Add `cameraScript` state to VeltroApp component
   - Pass `cameraScript` to Scene component
   - In Scene, create CameraDirector component that reads script and updates camera
   - Use `useFrame` to interpolate between keyframes based on current frame number
   - Apply easing functions (linear, easeIn, easeOut, easeInOut) using standard easing equations
   - Apply optional effects (slow-motion by adjusting frame delta, shake by adding noise to position)
   - When script completes, return camera control to OrbitControls

## Testing Strategy

### Validation Approach

The testing strategy follows a two-phase approach: first, measure performance metrics on unfixed code to establish baseline counterexamples, then verify the fix achieves target performance while preserving all visual and interactive behavior.

### Exploratory Bug Condition Checking

**Goal**: Measure performance metrics on the UNFIXED code to establish baseline counterexamples. Confirm the root cause analysis by observing high draw call counts, low FPS, high battery drain, invisible trail, and no adaptive quality.

**Test Plan**: Write performance measurement tests that instrument the 3D scene to count draw calls, measure FPS, track battery consumption, check trail visibility, and verify PerformanceMonitor usage. Run these tests on the UNFIXED code to observe the performance issues and validate the root cause hypotheses.

**Test Cases**:
1. **Draw Call Count Test**: Instrument the renderer to count draw calls per frame (will show 30+ on unfixed code)
2. **FPS Measurement Test**: Use `stats.js` or similar to measure FPS on a mobile device or throttled desktop (will show <30 FPS on unfixed code)
3. **Battery Drain Test**: Measure battery consumption during 5 minutes of idle mode (will show high drain on unfixed code)
4. **Trail Visibility Test**: Check if THREE.Points exists in the scene graph for the ball trail (will be missing on unfixed code)
5. **Performance Monitor Test**: Check if PerformanceMonitor is instantiated and has callbacks (will be missing on unfixed code)
6. **Emissive Material Test**: Count meshes using emissive properties (will show 20 on unfixed code)
7. **Static Camera Test**: Verify camera position remains unchanged during goal replay (will be static on unfixed code)
8. **Groq Integration Test**: Check if Groq API is called during goal replay (will be missing on unfixed code)
9. **Camera Script Cache Test**: Verify cache is empty and all similar goals result in API calls (will show no caching on unfixed code)

**Expected Counterexamples**:
- Draw call count: 30+ (20 players × 2 meshes + 10+ pitch meshes)
- FPS on mobile: <30 FPS during active scenes
- Battery drain: High consumption even during idle mode
- Ball trail: Invisible (no Points element rendered)
- Performance adaptation: None (PerformanceMonitor not active)
- Glow effects: Expensive (using emissive materials)
- Camera during replay: Static (no cinematic movement)
- Groq integration: Missing (no API calls)
- Camera script caching: None (no cache implementation)

### Fix Checking

**Goal**: Verify that for all rendering states where the bug condition holds, the fixed rendering system produces the expected performance improvements.

**Pseudocode:**
```
FOR ALL renderState WHERE isBugCondition(renderState) DO
  metrics := measurePerformance_fixed(renderState)
  ASSERT metrics.drawCalls < 10
  ASSERT metrics.fps >= 60 (on mobile)
  ASSERT metrics.batteryDrain < baseline * 0.6 (40% reduction during idle)
  ASSERT metrics.ballTrailVisible == true
  ASSERT metrics.performanceMonitorActive == true
END FOR
```

### Preservation Checking

**Goal**: Verify that for all visual elements, user interactions, and game logic that do NOT involve the internal rendering implementation, the fixed code produces the same observable behavior as the original code.

**Pseudocode:**
```
FOR ALL interaction WHERE NOT isBugCondition(interaction) DO
  ASSERT behavior_original(interaction) == behavior_fixed(interaction)
END FOR
```

**Testing Approach**: Property-based testing is recommended for preservation checking because:
- It generates many test cases automatically across the interaction domain
- It catches edge cases that manual unit tests might miss (e.g., specific player positions, camera angles, mode transitions)
- It provides strong guarantees that visual appearance and interactions are unchanged for all non-rendering aspects

**Test Plan**: Capture screenshots and interaction recordings on UNFIXED code for various scenarios (different modes, camera angles, player selections, goal replays), then write property-based tests that compare the fixed code's output to the baseline.

**Test Cases**:
1. **Player Position Preservation**: Verify all 20 players render at correct positions after optimization
2. **Player Color Preservation**: Verify home team uses #7B2FFF and away team uses #00FFD1
3. **Mode Transition Preservation**: Verify clicking Energy Orb cycles through modes correctly
4. **Goal Replay Preservation**: Verify selecting a goal highlights the scorer and displays banner
5. **Ball Animation Preservation**: Verify ball follows correct paths (figure-8 vs gentle float)
6. **Camera Control Preservation**: Verify OrbitControls work with same constraints
7. **HTML Overlay Preservation**: Verify all UI elements render and function correctly
8. **Player Label Preservation**: Verify name labels display above each player
9. **Glow Effect Preservation**: Verify glow rings animate at player feet
10. **Visual Regression Test**: Compare screenshots of fixed vs unfixed code across multiple scenarios

### Unit Tests

- Test instanced rendering creates correct number of instances (2 for teams)
- Test texture atlas loads and applies correctly to pitch plane
- Test frameloop="demand" stops rendering when idle
- Test invalidate() is called on state changes
- Test halo meshes are created with correct scale and material
- Test ball trail Points element exists and updates
- Test PerformanceMonitor callbacks are registered
- Test draw call count is <10 after optimization
- Test FPS is >=60 on mobile after optimization
- Test Groq API response time is <150ms
- Test camera script contains valid keyframes with positions, targets, FOV, easing
- Test camera interpolation produces smooth motion between keyframes
- Test camera script cache reduces API calls by 60-70%
- Test OrbitControls are disabled during cinematic replay
- Test OrbitControls are re-enabled after replay completes

### Property-Based Tests

- Generate random player positions and verify all render correctly with instancing
- Generate random camera angles and verify visual appearance is preserved
- Generate random mode transitions and verify state management works correctly
- Generate random goal selections and verify replay behavior is preserved
- Test across many device profiles (high-end, mid-range, low-end) to verify adaptive quality
- Generate random goal events (different scorer zones, goal types, match minutes) and verify Groq generates valid camera scripts
- Generate similar goal events and verify cache hit rate is 60-70%
- Generate random keyframe sequences and verify interpolation produces smooth camera motion
- Test camera script with various easing functions (linear, easeIn, easeOut, easeInOut) and verify correct application

### Integration Tests

- Test full game flow with optimized rendering (idle → live → playing → sharing)
- Test switching between modes and verifying performance metrics
- Test goal replay selection with performance monitoring active
- Test camera controls with optimized scene rendering
- Test HTML overlays with demand-based frame loop
- Test battery consumption during extended idle periods
- Test visual regression across multiple scenarios (screenshot comparison)
- Test Groq API integration end-to-end (goal event → API call → camera script → interpolation → cinematic replay)
- Test camera script caching across multiple goal replays
- Test OrbitControls disable/enable during cinematic replay transitions
- Test slow-motion and shake effects from camera script fx
- Test camera script with max 6 keyframes constraint
- Test Groq prompt stays under 200 tokens for speed optimization
