# Bugfix Requirements Document

## Introduction

The Veltro PWA implementation has multiple critical issues preventing proper installation, functionality, and engagement features. The manifest.json references non-existent icon files causing 404 errors, the service worker fails to pre-cache assets, push notifications cannot function due to missing VAPID key configuration, background sync has only stub implementation, the xG Crowd Sound Engine lacks proper PWA offline support and iOS AudioContext handling, and the XP/Leaderboard system is not integrated with service worker background sync for offline XP queueing. These issues prevent the PWA from being installable, functioning offline as intended, and providing seamless engagement features in offline-first scenarios.

## Bug Analysis

### Current Behavior (Defect)

1.1 WHEN the PWA attempts to load icon files referenced in manifest.json THEN the system returns 404 errors because the icons array is empty and no icon files exist in public/icons/

1.2 WHEN the service worker attempts to pre-cache assets during installation THEN the system fails with "TypeError: Failed to execute 'addAll' on 'Cache': Request failed" because referenced assets (like icons) don't exist

1.3 WHEN the service worker attempts to show push notifications THEN the system references non-existent icon files (/icons/icon-192x192.png, /icons/icon-96x96.png) causing notification display failures

1.4 WHEN the client attempts to subscribe to push notifications THEN the system cannot retrieve the VAPID public key because getVapidPublicKey() looks for it in __NEXT_DATA__ which is not populated

1.5 WHEN the service worker receives a 'sync' event for background sync THEN the system references an empty stub implementation because syncFailedRequests() is an empty function with only a console.log

1.6 WHEN the user watches a replay offline THEN the audio does not play because the CrowdSoundEngine's AudioContext remains in suspended state and there is no proper offline caching strategy for the audio engine initialization

1.7 WHEN the user taps to watch a replay on iPhone Safari THEN the audio does not play because AudioProvider.tsx's unlock handler calls AudioContext.resume() asynchronously instead of synchronously within the user gesture event handler

1.8 WHEN the user earns XP while offline (watching replays, making predictions) THEN the POST request to /api/xp fails and the XP award is lost forever because there is no IndexedDB queue integration with the service worker's background sync for failed XP requests

### Expected Behavior (Correct)

2.1 WHEN the PWA attempts to load icon files referenced in manifest.json THEN the system SHALL successfully load all required icon sizes (72x72, 96x96, 128x128, 144x144, 152x152, 192x192, 384x384, 512x512) without 404 errors

2.2 WHEN the service worker attempts to pre-cache assets during installation THEN the system SHALL successfully cache all assets in ASSETS_TO_CACHE array including manifest.json and the offline page

2.3 WHEN the service worker attempts to show push notifications THEN the system SHALL display notifications with valid icon and badge images that exist in the public/icons/ directory

2.4 WHEN the client attempts to subscribe to push notifications THEN the system SHALL retrieve the VAPID public key from process.env.NEXT_PUBLIC_VAPID_KEY and successfully create a push subscription

2.5 WHEN the service worker receives a 'sync' event for background sync THEN the system SHALL retrieve queued failed requests from IndexedDB (including failed XP award requests) and retry them when the network is available, removing successfully retried requests from the queue

2.6 WHEN the user watches a replay offline THEN the system SHALL play procedural crowd audio using the cached CrowdSoundEngine with proper AudioContext state management and offline-capable initialization

2.7 WHEN the user taps to watch a replay on iPhone Safari THEN the system SHALL unlock the AudioContext synchronously within the user gesture event handler and play audio immediately without requiring additional user interaction

2.8 WHEN the user earns XP while offline THEN the system SHALL queue the failed /api/xp POST request in IndexedDB with all XP award data (action, matchId, metadata), register a background sync event, and retry the request when connectivity returns, ensuring XP awards are never lost

### Unchanged Behavior (Regression Prevention)

3.1 WHEN the service worker handles fetch requests for GLB models THEN the system SHALL CONTINUE TO use the cache-forever strategy for immutable assets

3.2 WHEN the service worker handles fetch requests for API routes THEN the system SHALL CONTINUE TO use the network-first strategy with 3s timeout

3.3 WHEN the service worker handles fetch requests for live match data THEN the system SHALL CONTINUE TO use the stale-while-revalidate strategy with 60s TTL

3.4 WHEN the service worker handles fetch requests for static assets THEN the system SHALL CONTINUE TO use the cache-first strategy

3.5 WHEN the InstallPrompt component triggers THEN the system SHALL CONTINUE TO show the prompt after 30 seconds or after 2 replays viewed

3.6 WHEN the service worker activates THEN the system SHALL CONTINUE TO clean up old cache versions and claim clients

3.7 WHEN push notification actions are clicked THEN the system SHALL CONTINUE TO open the correct URL with match and goal parameters

3.8 WHEN the service worker handles non-HTTP(S) requests THEN the system SHALL CONTINUE TO skip caching and return the fetch result directly

3.9 WHEN the CrowdSoundEngine generates audio based on xG values THEN the system SHALL CONTINUE TO use the existing algorithm (low xG 0.0-0.15 = louder burst with longer tail, mid xG 0.15-0.5 = standard roar, high xG 0.5-1.0 = shorter tail) without modification

3.10 WHEN the CrowdSoundEngine generates pink noise for crowd texture THEN the system SHALL CONTINUE TO use the existing Voss-McCartney algorithm with the same normalization factor (0.11)

3.11 WHEN the CrowdSoundEngine generates celebration stingers THEN the system SHALL CONTINUE TO use FM synthesis with the same frequency ratios (root, major third at 1.25x, fifth at 1.5x)

3.12 WHEN the XP engine calculates point awards THEN the system SHALL CONTINUE TO use the existing XP_TABLE values (REPLAY_WATCHED: 10, REPLAY_SHARED: 25, PREDICTION_CORRECT_SCORE: 50, PREDICTION_CORRECT_WINNER: 20, RIVALRY_ROOM_JOINED: 15, AURA_UNLOCKED: 5, STREAK_BONUS: 10, WORLDIE_BONUS: 30)

3.13 WHEN the XP engine determines user tier THEN the system SHALL CONTINUE TO use the existing TIER_THRESHOLDS (Scout: 0, Fan: 100, Ultra: 500, Legend: 2000, Oracle: 10000)

3.14 WHEN the streak tracker evaluates daily activity THEN the system SHALL CONTINUE TO use the existing logic (24-48 hour window continues streak, >48 hours resets to 1)

3.15 WHEN the XP API enforces rate limiting THEN the system SHALL CONTINUE TO use the existing limit (100 actions per hour per user fingerprint)

3.16 WHEN the leaderboard displays user rankings THEN the system SHALL CONTINUE TO use Redis ZREVRANGE for high-to-low sorting and ZREVRANK for individual rank calculation
