# PWA Implementation Fix Bugfix Design

## Overview

The Veltro PWA implementation has seven critical defects preventing proper installation, offline functionality, and engagement features. The manifest.json references non-existent icon files causing 404 errors, the service worker fails to pre-cache assets due to missing resources, push notifications cannot display properly due to missing icon references, VAPID key configuration is broken preventing push subscriptions, background sync has only stub implementation, the xG Crowd Sound Engine lacks proper PWA offline caching and iOS AudioContext handling, and the XP/Leaderboard system is not integrated with service worker background sync for offline XP queueing. This fix will generate the required PWA icons, update manifest.json with correct icon references, fix the service worker pre-cache list, implement proper VAPID key retrieval, add functional background sync with IndexedDB queue management, ensure audio engine works offline with proper iOS unlocking, and integrate XP tracking with background sync for offline-first engagement.

## Glossary

- **Bug_Condition (C)**: The condition that triggers any of the seven PWA defects - missing icon files, failed pre-caching, broken push notification icons, missing VAPID key, non-functional background sync, audio engine not PWA-ready, or XP system not offline-capable
- **Property (P)**: The desired behavior when PWA features are used - icons load successfully, assets pre-cache correctly, notifications display with icons, push subscriptions work with VAPID keys, background sync retries failed requests, audio plays offline with iOS support, and XP awards queue offline
- **Preservation**: Existing service worker caching strategies (cache-forever, cache-first, network-first, stale-while-revalidate), install prompt triggers, notification click handlers, audio synthesis algorithms, and XP calculation logic that must remain unchanged
- **ASSETS_TO_CACHE**: Array in public/sw.js defining resources to pre-cache during service worker installation
- **manifest.json**: PWA manifest file in public/ directory that defines app metadata and icon references
- **VAPID Key**: Voluntary Application Server Identification key pair used for Web Push authentication
- **Background Sync**: Service worker feature that retries failed network requests when connectivity is restored
- **IndexedDB**: Browser database used to queue failed requests for background sync retry
- **CrowdSoundEngine**: Web Audio API class in lib/audio/crowd-engine.ts that synthesizes procedural stadium sounds based on xG values
- **AudioContext**: Web Audio API interface requiring user gesture unlock on iOS/Safari
- **XP_TABLE**: Point value mapping in lib/xp-engine.ts defining rewards for user actions
- **TIER_THRESHOLDS**: Progression levels (Scout, Fan, Ultra, Legend, Oracle) with XP requirements

## Bug Details

### Bug Condition

The bugs manifest across seven distinct scenarios in the PWA implementation. The icon loading fails when manifest.json references non-existent files, service worker installation fails when pre-caching missing assets, push notifications fail to display properly when referencing missing icon files, push subscription fails when VAPID key cannot be retrieved, background sync does nothing when sync events are triggered, audio engine fails to work offline or on iOS without proper AudioContext unlocking, and XP awards fail when offline because there's no queue mechanism for failed /api/xp requests.

**Formal Specification:**
```
FUNCTION isBugCondition(input)
  INPUT: input of type PWAOperation
  OUTPUT: boolean
  
  RETURN (input.operation == "LOAD_ICON" AND NOT fileExists(input.iconPath))
         OR (input.operation == "PRECACHE_ASSETS" AND ANY asset IN ASSETS_TO_CACHE WHERE NOT fileExists(asset))
         OR (input.operation == "SHOW_NOTIFICATION" AND (NOT fileExists(input.notificationIcon) OR NOT fileExists(input.notificationBadge)))
         OR (input.operation == "SUBSCRIBE_PUSH" AND getVapidPublicKey() == undefined)
         OR (input.operation == "BACKGROUND_SYNC" AND syncFailedRequests() == STUB_IMPLEMENTATION)
         OR (input.operation == "PLAY_AUDIO_OFFLINE" AND (audioContext.state == "suspended" OR NOT audioBuffersCached()))
         OR (input.operation == "AWARD_XP_OFFLINE" AND navigator.onLine == false AND NOT xpRequestQueued(input.xpData))
END FUNCTION
```

### Examples

- **Icon Loading**: Browser requests /icons/icon-192x192.png from manifest.json → 404 error because public/icons/ directory is empty
- **Service Worker Pre-cache**: SW install event calls cache.addAll(ASSETS_TO_CACHE) → TypeError because manifest.json references missing icons
- **Push Notification Display**: SW push event tries to show notification with icon: '/icons/icon-192x192.png' → notification displays without icon or fails
- **Push Subscription**: Client calls subscribeToPush() → getVapidPublicKey() returns undefined because __NEXT_DATA__.props.pageProps.vapidKey doesn't exist
- **Background Sync**: SW sync event fires with tag 'sync-api-requests' → syncFailedRequests() logs message but doesn't retry any requests
- **Audio Offline**: User watches replay offline → CrowdSoundEngine.playGoalRoar() fails silently because AudioContext is suspended and no unlock handler exists
- **Audio iOS**: User on iPhone taps to watch replay → audio doesn't play because AudioContext requires user gesture unlock but AudioProvider doesn't implement iOS-specific unlock pattern
- **XP Offline**: User watches replay while offline → XP award request to /api/xp fails and is lost forever because there's no IndexedDB queue for failed XP requests

## Expected Behavior

### Preservation Requirements

**Unchanged Behaviors:**
- Service worker caching strategies (cache-forever for GLB models, cache-first for static assets, network-first for API routes, stale-while-revalidate for live data) must continue to work exactly as before
- InstallPrompt component triggers (after 30 seconds or after 2 replays viewed) must remain unchanged
- Service worker activation cleanup of old caches must continue to work
- Push notification click handlers that open URLs with match and goal parameters must remain unchanged
- Service worker skip of non-HTTP(S) requests must continue to work
- Service worker skip of Next.js internal routes (__nextjs, _next/static/hmr, webpack-hmr) must remain unchanged
- CrowdSoundEngine audio synthesis algorithms (xG-based roar scaling, pink noise generation, FM synthesis for celebration) must remain unchanged
- XP_TABLE point values and TIER_THRESHOLDS progression levels must remain unchanged
- Streak tracking logic (24-48 hour window, reset after 48 hours) must remain unchanged
- Rate limiting (100 XP actions per hour) must remain unchanged

**Scope:**
All inputs that do NOT involve the seven specific bug conditions (icon loading, pre-caching, notification display, push subscription, background sync, audio offline/iOS, XP offline queueing) should be completely unaffected by this fix. This includes:
- All existing fetch request handling and caching strategies
- Install prompt display logic and dismissal tracking
- Service worker lifecycle events (activate, message)
- Notification click action handling
- Request filtering for development routes
- Audio synthesis algorithms and sound generation logic
- XP calculation formulas and tier progression thresholds
- Leaderboard ranking and display logic

## Hypothesized Root Cause

Based on the bug description and code analysis, the root causes are:

1. **Missing Icon Files**: The public/icons/ directory exists but is empty (only contains .gitkeep). The manifest.json has an empty icons array, and no icon generation script or assets were created during PWA setup.

2. **Incomplete Pre-cache List**: The ASSETS_TO_CACHE array in public/sw.js only includes '/' and '/manifest.json', but doesn't include the offline.html page that exists in public/. Additionally, the pre-cache fails because manifest.json references non-existent icons.

3. **Hardcoded Icon Paths in Service Worker**: The push event handler in public/sw.js hardcodes icon paths (/icons/icon-192x192.png, /icons/icon-96x96.png) that don't exist, causing notification display failures.

4. **Incorrect VAPID Key Retrieval**: The getVapidPublicKey() function in src/lib/push-notifications.ts looks for the key in window.__NEXT_DATA__.props.pageProps.vapidKey, but Next.js doesn't automatically populate this. The correct approach is to read from process.env.NEXT_PUBLIC_VAPID_KEY directly.

5. **Stub Background Sync Implementation**: The syncFailedRequests() function in public/sw.js is an empty stub with only a console.log. There's no IndexedDB queue to store failed requests, no retry logic, and no actual implementation.

6. **Audio Engine Not PWA-Ready**: The CrowdSoundEngine in src/lib/audio/crowd-engine.ts exists and works, but AudioProvider.tsx has incomplete iOS AudioContext unlocking. The unlock handler only listens for click/touchstart on window, but iOS Safari requires the AudioContext.resume() to be called directly in the event handler, not asynchronously. Additionally, there's no service worker caching strategy for the audio engine's procedurally generated sounds (they're synthesized in-memory, which is correct, but the engine initialization code isn't cached for offline use).

7. **Audio Engine Not PWA-Ready**: The CrowdSoundEngine in src/lib/audio/crowd-engine.ts exists and works, but AudioProvider.tsx has incomplete iOS AudioContext unlocking. The unlock handler only listens for click/touchstart on window, but iOS Safari requires the AudioContext.resume() to be called directly in the event handler, not asynchronously. Additionally, there's no service worker caching strategy for the audio engine's procedurally generated sounds (they're synthesized in-memory, which is correct, but the engine initialization code isn't cached for offline use).

7. **XP System Not Offline-Capable**: The XP engine in src/lib/xp-engine.ts and API route in src/app/api/xp/route.ts work perfectly online, but there's no integration with service worker background sync. When a user earns XP offline (watching replays, making predictions), the POST request to /api/xp fails and is lost. The service worker's syncFailedRequests() stub doesn't queue these failed XP requests in IndexedDB for retry when connectivity returns. This breaks the engagement loop for offline-first PWA usage.

## Feature Context: xG Crowd Sound Engine

The xG Crowd Sound Engine is a procedural audio system that generates reactive stadium sounds based on goal quality (xG values). It's already implemented in the codebase but needs PWA integration fixes.

**Existing Implementation**:
- **CrowdSoundEngine class** (lib/audio/crowd-engine.ts): Synthesizes audio using Web Audio API
  - `buildCrowdRoar(xG, matchImportance)`: Generates crowd reactions scaled by goal spectacularity
    - Low xG (0.0-0.15): LOUD burst, long tail, pitch rises 60Hz (spectacular "worldie" goals)
    - Mid xG (0.15-0.5): Standard roar, medium tail, pitch rises 20Hz
    - High xG (0.5-1.0): Immediate roar, shorter tail, pitch rises 10Hz (routine tap-ins)
  - Uses OscillatorNode (~120Hz sawtooth), BiquadFilterNode (200-4000Hz bandpass), GainNode for envelope
  - Pink noise layer (Voss-McCartney algorithm) for crowd texture
  - `buildSlowMoCue(durationMs)`: Deep rumble at 60Hz + high shimmer at 4000Hz
  - `buildCelebrationStinger()`: 3-note ascending chord (root, major third, fifth) with FM synthesis

- **AudioProvider.tsx** (components/providers/AudioProvider.tsx): React context for audio lifecycle
  - Manages CrowdSoundEngine instance
  - Provides playGoalRoar(), playSlowMo(), playCelebration() hooks
  - Handles mute/unmute state with localStorage persistence
  - **INCOMPLETE**: iOS AudioContext unlock handler is async (needs to be synchronous)

- **AudioControl.tsx** (components/ui/AudioControl.tsx): Mute/unmute toggle UI
  - Animated waveform icon (3 bars with staggered animation)
  - Volume2/VolumeX icons from lucide-react
  - Fixed position (top-right, z-index 80)

**PWA Integration Issues**:
1. AudioContext remains suspended on iOS because unlock happens asynchronously
2. No offline caching strategy (audio is procedural, so no files to cache, but engine code needs to be available offline)
3. No fallback for suspended AudioContext state before playback

## Feature Context: XP and Leaderboard System

The XP and Leaderboard system is a gamification layer that rewards user engagement and displays social competition. It's already implemented but needs offline queueing integration.

**Existing Implementation**:
- **XP Engine** (lib/xp-engine.ts): Core progression logic
  - `XP_TABLE`: Point values for actions (REPLAY_WATCHED: 10, REPLAY_SHARED: 25, PREDICTION_CORRECT_SCORE: 50, etc.)
  - `TIER_THRESHOLDS`: Progression levels (Scout: 0, Fan: 100, Ultra: 500, Legend: 2000, Oracle: 10000)
  - `awardXP(userId, action, matchId)`: Atomic Redis ZINCRBY for global and match-specific leaderboards
  - `getLeaderboard(scope, limit)`: Redis ZREVRANGE for top performers
  - `getUserRank(userId)`: Redis ZREVRANK for individual rank + tier calculation

- **Streak Tracker** (lib/streak-tracker.ts): Daily engagement rewards
  - `checkStreak(userId)`: Evaluates 24-48 hour return window
  - Streak continues if user returns within 48 hours, resets to 1 if >48 hours
  - Bonus XP: 10 points per day (up to 7-day cap)
  - Stores in Redis hash: currentStreak, lastActive, longestStreak

- **XP API Route** (app/api/xp/route.ts): Centralized XP dispatcher
  - Rate limiting: 100 actions/hour per user (Upstash Ratelimit)
  - Fingerprint-based auth: SHA256 hash of IP + User-Agent
  - Integrates streak bonus calculation
  - Returns XPResult: { newTotal, gained, tierUp, newUnlocks, streakCount, streakBonus }

- **XPBadge.tsx** (components/ui/XPBadge.tsx): Real-time XP notification
  - Animated "+XP" badge (bottom-right, slides in from right)
  - Full-screen tier-up celebration with Crown icon and aura unlock feedback
  - Uses framer-motion for FLIP animations

- **LeaderboardPanel.tsx** (components/ui/LeaderboardPanel.tsx): Social competition UI
  - Side-panel (left, z-index 100) with global/match scope toggle
  - Top 50 rankings with user avatars, tier badges, and XP scores
  - User's own rank displayed at bottom with progress to next tier
  - FLIP animations for rank changes

**PWA Integration Issues**:
1. No IndexedDB queue for failed /api/xp requests when offline
2. No service worker background sync integration for XP awards
3. XP awards are lost forever if user is offline during engagement actions
4. No client-side notification when queued XP is successfully synced after reconnection

## Correctness Properties

Property 1: Bug Condition - PWA Features Function Correctly

_For any_ PWA operation where the bug condition holds (missing icons, failed pre-cache, broken notifications, missing VAPID key, stub sync, audio offline/iOS issues, or XP offline failures), the fixed implementation SHALL provide the required resources and functionality so that icons load successfully (all 8 required sizes), assets pre-cache without errors, push notifications display with proper icons, push subscriptions retrieve valid VAPID keys, background sync retries queued failed requests from IndexedDB, audio engine works offline with proper iOS AudioContext unlocking, and XP awards are queued offline and synced when connectivity returns.

**Validates: Requirements 2.1, 2.2, 2.3, 2.4, 2.5, 2.6 (audio offline), 2.7 (XP offline)**

Property 2: Preservation - Existing PWA Behavior

_For any_ PWA operation that does NOT involve the seven bug conditions (existing caching strategies, install prompt triggers, lifecycle events, notification actions, request filtering, audio synthesis algorithms, XP calculations, tier thresholds, streak logic), the fixed code SHALL produce exactly the same behavior as the original code, preserving all fetch handling strategies, install prompt logic, service worker activation cleanup, notification click handlers, development route filtering, audio generation algorithms, XP point values, tier progression, and rate limiting.

**Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8, 3.9 (audio algorithms), 3.10 (XP calculations)**

## Fix Implementation

### Changes Required

Assuming our root cause analysis is correct:

**File**: `public/icons/` (new directory with generated icons)

**Specific Changes**:
1. **Generate PWA Icons**: Create 8 icon sizes (72x72, 96x96, 128x128, 144x144, 152x152, 192x192, 384x384, 512x512) with Veltro branding
   - Use gradient background (#7B2FFF to #A167FF)
   - Center white "V" logo
   - Export as PNG files with proper naming (icon-{size}x{size}.png)

**File**: `public/manifest.json`

**Specific Changes**:
2. **Update Icons Array**: Replace empty icons array with complete icon definitions
   - Add all 8 icon sizes with correct src paths
   - Set appropriate sizes and type properties
   - Add purpose: "any maskable" for adaptive icons

**File**: `public/sw.js`

**Specific Changes**:
3. **Fix Pre-cache Asset List**: Update ASSETS_TO_CACHE array
   - Add '/offline.html' to the pre-cache list
   - Ensure all referenced assets exist before deployment
   - Keep error handling for failed pre-cache attempts

4. **Implement Background Sync with XP Queue Support**: Replace stub syncFailedRequests() with functional implementation
   - Create IndexedDB database 'veltro-sync' with 'failed-requests' object store
   - Queue failed POST/PUT/DELETE requests in IndexedDB during fetch failures
   - Add special handling for /api/xp requests to preserve XP award data
   - Retrieve and retry queued requests in syncFailedRequests()
   - Remove successfully retried requests from IndexedDB
   - Add helper functions: queueFailedRequest(), getQueuedRequests(), removeQueuedRequest()
   - Register sync event with tag 'sync-api-requests' when requests are queued

**File**: `src/lib/push-notifications.ts`

**Specific Changes**:
5. **Fix VAPID Key Retrieval**: Update getVapidPublicKey() function
   - Remove window.__NEXT_DATA__ lookup logic
   - Return process.env.NEXT_PUBLIC_VAPID_KEY directly
   - Add runtime check for undefined and throw descriptive error

**File**: `src/components/providers/AudioProvider.tsx`

**Specific Changes**:
6. **Fix iOS AudioContext Unlocking**: Update AudioProvider component
   - Move AudioContext.resume() call directly into event handler (not async)
   - Add iOS-specific detection (check for webkit prefix)
   - Ensure unlock happens synchronously within user gesture
   - Add fallback for suspended state check before playing sounds
   - Keep existing localStorage mute state persistence

**Implementation Details for Audio Offline Support**:
The CrowdSoundEngine already exists and works correctly - it synthesizes audio procedurally using Web Audio API (OscillatorNode, BiquadFilterNode, GainNode) with no external audio files. The issue is that the AudioProvider's iOS unlock pattern is incomplete. The fix requires:

- Change unlock handler from async to synchronous: `const unlock = () => { engine.current?.resume(); }` (remove async/await)
- Ensure resume() is called directly in the event handler, not in a Promise chain
- Add state check before playing: if AudioContext is suspended, attempt resume before playback
- The audio synthesis algorithms (xG-based roar scaling, pink noise generation, FM synthesis) remain unchanged

**File**: `public/sw.js`

**Specific Changes for XP Background Sync Integration**:
7. **Enhance Background Sync with XP Queue Support**: Extend the IndexedDB implementation
   - Add special detection for /api/xp requests in the fetch event handler
   - When /api/xp POST fails (network error), extract request body and queue in IndexedDB
   - Store XP request data: { url: '/api/xp', method: 'POST', body: { action, matchId, metadata }, timestamp }
   - In syncFailedRequests(), prioritize XP requests for retry (they're time-sensitive for leaderboards)
   - After successful retry, parse response and optionally show XPBadge notification
   - Preserve existing XP calculation logic - only the transport layer changes

**Implementation Details for XP Offline Queueing**:
The XP engine (lib/xp-engine.ts), API route (app/api/xp/route.ts), and UI components (XPBadge.tsx, LeaderboardPanel.tsx) already exist and work correctly online. The issue is that when offline, the POST request to /api/xp fails and the XP award is lost. The fix requires:

- Intercept failed /api/xp requests in service worker fetch handler
- Clone request body before it's consumed
- Store in IndexedDB: `{ id: timestamp, url, method, headers, body, timestamp }`
- Register sync event: `self.registration.sync.register('sync-api-requests')`
- In sync handler, retrieve queued XP requests and retry with original body
- On success (200 response), remove from queue and optionally post message to client for UI update
- The XP_TABLE values, TIER_THRESHOLDS, streak logic, and rate limiting remain unchanged

**File**: `.env.local.example` (documentation)

**Specific Changes**:
8. **Document VAPID Key Requirement**: Add example environment variable
   - Add NEXT_PUBLIC_VAPID_KEY=your_vapid_public_key_here
   - Add comment explaining how to generate VAPID keys using web-push library

## Testing Strategy

### Validation Approach

The testing strategy follows a two-phase approach: first, surface counterexamples that demonstrate the bugs on unfixed code, then verify the fix works correctly and preserves existing behavior. Each of the seven bug conditions will be tested independently with exploratory tests on unfixed code, followed by fix verification and preservation checking.

### Exploratory Bug Condition Checking

**Goal**: Surface counterexamples that demonstrate the bugs BEFORE implementing the fix. Confirm or refute the root cause analysis for each of the five defects. If we refute, we will need to re-hypothesize.

**Test Plan**: Write tests that attempt to use each PWA feature and observe failures. Run these tests on the UNFIXED code to understand the root causes.

**Test Cases**:
1. **Icon Loading Test**: Request manifest.json and verify icon URLs return 404 (will fail on unfixed code)
2. **Service Worker Pre-cache Test**: Trigger SW install event and observe cache.addAll() TypeError (will fail on unfixed code)
3. **Push Notification Display Test**: Simulate push event and verify notification shows without icons (will fail on unfixed code)
4. **Push Subscription Test**: Call subscribeToPush() and observe VAPID key undefined error (will fail on unfixed code)
5. **Background Sync Test**: Trigger sync event and verify syncFailedRequests() does nothing (will fail on unfixed code)
6. **Audio Offline Test**: Disconnect network, watch replay, verify audio doesn't play (will fail on unfixed code)
7. **Audio iOS Test**: Test on iPhone Safari, verify AudioContext remains suspended after tap (will fail on unfixed code)
8. **XP Offline Test**: Disconnect network, watch replay, verify XP request fails and is not queued (will fail on unfixed code)

**Expected Counterexamples**:
- Icon URLs return 404 because public/icons/ directory is empty
- Service worker installation fails with TypeError during pre-cache
- Push notifications display without icons or fail to display
- Push subscription fails with "VAPID public key missing" error
- Background sync logs message but doesn't retry any requests
- Audio doesn't play offline because AudioContext is suspended
- Audio doesn't play on iOS because unlock handler is async
- XP awards are lost when offline because no queue exists
- Possible causes: missing icon generation, incomplete pre-cache list, hardcoded non-existent paths, incorrect env var access, stub implementation, incomplete iOS unlock, missing XP queue integration

### Fix Checking

**Goal**: Verify that for all inputs where the bug condition holds, the fixed implementation produces the expected behavior.

**Pseudocode:**
```
FOR ALL input WHERE isBugCondition(input) DO
  result := fixedPWAOperation(input)
  ASSERT expectedBehavior(result)
END FOR
```

**Specific Fix Checks**:
1. **Icon Loading**: Verify all 8 icon sizes load successfully with 200 status codes
2. **Service Worker Pre-cache**: Verify SW install completes without errors and all assets are cached
3. **Push Notification Display**: Verify notifications show with proper icon and badge images
4. **Push Subscription**: Verify subscribeToPush() successfully creates subscription with VAPID key
5. **Background Sync**: Verify failed requests are queued in IndexedDB and retried on sync event
6. **Audio Offline**: Verify audio plays when offline after proper caching
7. **Audio iOS**: Verify audio plays on iPhone Safari after single tap (synchronous unlock)
8. **XP Offline**: Verify XP requests are queued in IndexedDB when offline and synced when online

### Preservation Checking

**Goal**: Verify that for all inputs where the bug condition does NOT hold, the fixed code produces the same result as the original code.

**Pseudocode:**
```
FOR ALL input WHERE NOT isBugCondition(input) DO
  ASSERT originalServiceWorker(input) = fixedServiceWorker(input)
END FOR
```

**Testing Approach**: Property-based testing is recommended for preservation checking because:
- It generates many test cases automatically across the input domain
- It catches edge cases that manual unit tests might miss
- It provides strong guarantees that behavior is unchanged for all non-buggy inputs

**Test Plan**: Observe behavior on UNFIXED code first for existing caching strategies and install prompt logic, then write property-based tests capturing that behavior.

**Test Cases**:
1. **Caching Strategy Preservation**: Observe that GLB models use cache-forever, static assets use cache-first, API routes use network-first, and live data uses stale-while-revalidate on unfixed code, then verify this continues after fix
2. **Install Prompt Preservation**: Observe that prompt shows after 30 seconds or 2 replays on unfixed code, then verify this continues after fix
3. **Lifecycle Event Preservation**: Observe that SW activation cleans up old caches on unfixed code, then verify this continues after fix
4. **Notification Action Preservation**: Observe that clicking notification actions opens correct URLs on unfixed code, then verify this continues after fix
5. **Request Filtering Preservation**: Observe that non-HTTP(S) and Next.js internal routes are skipped on unfixed code, then verify this continues after fix
6. **Audio Algorithm Preservation**: Observe that xG-based roar scaling (low xG = louder/longer, high xG = shorter) works on unfixed code, then verify this continues after fix
7. **XP Calculation Preservation**: Observe that XP_TABLE point values and tier thresholds work on unfixed code, then verify this continues after fix
8. **Streak Logic Preservation**: Observe that 24-48 hour streak window and reset logic work on unfixed code, then verify this continues after fix

### Unit Tests

- Test icon file existence for all 8 required sizes
- Test manifest.json parsing and icon array structure
- Test service worker pre-cache completion without errors
- Test IndexedDB queue operations (add, retrieve, remove)
- Test VAPID key retrieval from environment variable
- Test background sync retry logic with mock failed requests
- Test notification display with valid icon paths
- Test AudioContext unlock on iOS (synchronous resume in event handler)
- Test audio playback when AudioContext is suspended
- Test XP request queueing when offline
- Test XP request retry when connectivity returns
- Test CrowdSoundEngine xG-based roar scaling (low/mid/high xG)
- Test pink noise generation for crowd texture
- Test XP_TABLE point value lookups
- Test TIER_THRESHOLDS progression calculations
- Test streak window logic (24-48 hours)

### Property-Based Tests

- Generate random fetch requests and verify caching strategies remain unchanged
- Generate random install prompt triggers and verify timing logic preserved
- Generate random service worker lifecycle events and verify cleanup behavior
- Generate random notification actions and verify URL opening preserved
- Generate random request types and verify filtering logic unchanged
- Generate random xG values (0.0-1.0) and verify audio roar scaling follows correct pattern
- Generate random XP actions and verify point awards match XP_TABLE
- Generate random user activity patterns and verify streak calculations correct
- Generate random offline/online transitions and verify XP queue sync behavior

### Integration Tests

- Test full PWA installation flow: manifest load → icon display → SW registration → pre-cache completion
- Test full push notification flow: permission request → VAPID subscription → notification display with icons
- Test full background sync flow: network failure → request queued → sync event → request retried → queue cleared
- Test install prompt flow: page load → 30 second timer → prompt display → install action
- Test offline functionality: SW active → network offline → cached assets served → offline page displayed
- Test audio offline flow: SW active → network offline → watch replay → audio plays from cached engine
- Test audio iOS flow: iPhone Safari → tap replay → AudioContext unlocks synchronously → audio plays
- Test XP offline flow: network offline → watch replay → XP queued → network online → sync event → XP awarded → leaderboard updated
- Test XP engagement loop: watch replay → earn XP → tier up → unlock aura → notification displayed
- Test streak bonus flow: daily return → streak incremented → bonus XP awarded → 7-day cap enforced
