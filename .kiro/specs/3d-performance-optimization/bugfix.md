# Bugfix Requirements Document

## Introduction

The Veltro 3D soccer app suffers from severe performance issues on mobile devices due to inefficient rendering patterns. The current implementation uses individual meshes for each player (20 draw calls), multiple meshes for the pitch (10+ draw calls), continuous rendering even when idle, and expensive emissive materials for glow effects. These issues result in poor FPS, high battery drain, and excessive GPU load. Additionally, the ball trail system exists but is not visible, the imported PerformanceMonitor is never utilized for adaptive quality control, and goal replays use static camera positioning instead of cinematic camera movements.

This bugfix addresses the rendering inefficiencies to achieve 60 FPS on mobile devices, reduce draw calls from 30+ to under 10, decrease battery consumption by 40% during idle states, and implement a Groq-powered Real-Time Director system for cinematic goal replay camera control with sub-150ms response times.

## Bug Analysis

### Current Behavior (Defect)

1.1 WHEN rendering 20 players (10 home + 10 away) THEN the system creates 20 individual meshes resulting in 20 separate draw calls instead of using instanced rendering

1.2 WHEN rendering the pitch THEN the system creates 10+ separate mesh objects (base grass, 9 stripes, lines, circles) resulting in 10+ draw calls instead of using a single textured plane

1.3 WHEN the app is in idle mode with no user interaction THEN the system continuously renders every frame causing unnecessary battery drain

1.4 WHEN rendering player glow effects THEN the system uses emissive materials with high emissiveIntensity causing expensive GPU shader calculations

1.5 WHEN the ball moves THEN the system updates a trail position buffer but does not render THREE.Points making the trail invisible

1.6 WHEN FPS drops below target on low-end devices THEN the system does not adapt quality settings because PerformanceMonitor is imported but never instantiated or used

1.7 WHEN a goal replay is selected THEN the camera remains at a static position instead of generating cinematic camera movements that follow the ball and create dramatic angles

1.8 WHEN multiple similar goals occur (same scorer zone, goal type, match minute) THEN the system does not cache camera scripts resulting in redundant Groq API calls

### Expected Behavior (Correct)

2.1 WHEN rendering 20 players (10 home + 10 away) THEN the system SHALL use InstancedMesh with 2 instances (one for home team, one for away team) resulting in only 2 draw calls

2.2 WHEN rendering the pitch THEN the system SHALL use a single PlaneGeometry with a baked texture atlas containing all pitch markings resulting in 1 draw call

2.3 WHEN the app is in idle mode with no user interaction THEN the system SHALL use frameloop="demand" to stop continuous rendering and reduce battery consumption by 40%

2.4 WHEN rendering player glow effects THEN the system SHALL use the halo trick (scaled duplicate sphere with MeshBasicMaterial) instead of emissive materials to achieve zero additional GPU shader cost

2.5 WHEN the ball moves THEN the system SHALL render THREE.Points with the ring buffer of 24 positions to make the ball trail visible

2.6 WHEN FPS drops below 50 on low-end devices THEN the system SHALL use PerformanceMonitor to dynamically disable expensive effects and maintain target framerate

2.7 WHEN a goal replay is selected THEN the system SHALL call Groq API (llama-3.3-70b-versatile) with a deterministic JSON schema to generate a cinematic camera script with keyframes, easing, and effects in under 150ms

2.8 WHEN multiple similar goals occur (same scorer zone, goal type, match minute % 5) THEN the system SHALL cache camera scripts by hash to reduce Groq API calls by 60-70%

2.9 WHEN a camera script is received from Groq THEN the system SHALL interpolate between keyframes using CubicBezierCurve3 in the useFrame hook to produce smooth camera motion

2.10 WHEN a goal replay plays THEN the camera SHALL follow the scripted keyframes (start wide, follow ball, dramatic close-up on goal, pull back wide) with proper easing and optional slow-motion effects

### Unchanged Behavior (Regression Prevention)

3.1 WHEN rendering the 3D scene THEN the system SHALL CONTINUE TO display all 20 players with correct positions, colors, and team assignments

3.2 WHEN users interact with the Energy Orb or goal queue THEN the system SHALL CONTINUE TO switch between scene modes (idle, live, playing, sharing) correctly

3.3 WHEN a goal replay is selected THEN the system SHALL CONTINUE TO highlight the scoring player and display the goal banner

3.4 WHEN the ball animates THEN the system SHALL CONTINUE TO follow the correct path (figure-8 during playing, gentle float during idle)

3.5 WHEN users interact with OrbitControls THEN the system SHALL CONTINUE TO allow camera rotation and zoom within the defined constraints

3.6 WHEN rendering goal posts, lighting, and shadows THEN the system SHALL CONTINUE TO display these elements with correct visual appearance

3.7 WHEN displaying HTML overlays (score HUD, goal queue, action bar) THEN the system SHALL CONTINUE TO render these UI elements correctly positioned and interactive

3.8 WHEN OrbitControls are enabled during idle/live modes THEN the system SHALL CONTINUE TO allow manual camera control (this should be disabled during cinematic replays)

3.9 WHEN the Energy Orb is clicked to cycle modes THEN the system SHALL CONTINUE TO transition between idle, live, playing, and sharing modes correctly
