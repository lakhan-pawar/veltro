# Aura Skin System

The Aura Skin system is Veltro's core AI monetization feature, generating unique visual themes for player Vibe-Ghost silhouettes based on goal events.

## Architecture

### Core Components

1. **lib/aura-generator.ts** - AI generation engine
   - `generateAuraProfile()` - Groq-powered aura creation
   - `PRESET_AURAS` - 6 free presets (imported from constants)
   - Redis caching (7-day TTL)
   - Color validation and particle count clamping

2. **components/scene/AuraShader.tsx** - Custom shader material
   - Fresnel edge glow effect
   - Animated shimmer wave
   - Smooth aura transitions
   - Dual-color gradient support

3. **components/ui/AuraSelector.tsx** - UI component
   - Horizontal scroll of preset auras
   - AI generation CTA with loading state
   - Share functionality
   - Rate limit messaging

4. **app/api/aura/route.ts** - Edge API endpoint
   - POST endpoint for aura generation
   - Rate limiting: 3 free generations per user per day
   - Fingerprint-based tracking (IP + User-Agent)

### Data Flow

```
User clicks "Generate AI Aura"
  ↓
AuraSelector → POST /api/aura
  ↓
API checks rate limit (Redis)
  ↓
generateAuraProfile() → Groq AI
  ↓
Validate & sanitize output
  ↓
Cache in Redis (7 days)
  ↓
Return AuraProfile to UI
  ↓
AuraShader renders on VibeGhost
```

## Preset Auras (Free)

All users get access to 6 preset auras:

- **Phantom** - Dark purple ethereal presence (ghost trail)
- **Solar** - Blazing amber comet trail
- **Arctic** - Icy blue frozen aura (static trail)
- **Void** - Near-black plasma energy
- **Nova** - Bright white explosive burst (comet trail)
- **Circuit** - Electric green digital pulse (static trail)

## AI-Generated Auras (Paid)

Paid users can generate custom auras based on:
- Player name and stats
- Goal type (header, volley, etc.)
- Shot distance and xG
- Match importance
- Competition level

### Groq Prompt Strategy

The system uses a creative prompt that instructs Groq to act as a "visual effects director for a Gen Z sports app" and output JSON with:
- Unique aura name (1-2 words)
- Primary and secondary hex colors
- Trail style (comet/plasma/ghost/static)
- Particle count (10-60, scaled by goal importance)
- Punchy description (max 12 words)

### Rate Limiting

Free users: 3 generations per day (tracked by fingerprint)
After limit: Shows upgrade CTA with link to `/upgrade`

## Integration Example

```tsx
import { VibeGhost } from "@/components/3d/VibeGhost";
import { PRESET_AURAS } from "@/lib/constants/auras";

<VibeGhost 
  position={[0, 0, 0]}
  aura={PRESET_AURAS.phantom}
  auraIntensity={1.0}
  name="Player Name"
/>
```

## Shader Details

The AuraShader uses custom GLSL shaders:

**Vertex Shader:**
- Passes UV coordinates and world position to fragment shader

**Fragment Shader:**
- Base color fill with primaryColor
- Fresnel edge glow using `dot(normal, viewDir)`
- Animated shimmer: `sin(uTime * 2.0 + vPosition.y * 4.0)`
- Smooth transitions via `uBlendFactor`

**Uniforms:**
- `uPrimaryColor` - Main aura color (RGB)
- `uSecondaryColor` - Edge glow color (RGB)
- `uTime` - Animation time
- `uIntensity` - Overall effect intensity
- `uBlendFactor` - Transition smoothness

## Caching Strategy

- **Event Hash**: Deterministic hash from `matchId + playerName + minute + distance`
- **Cache Key**: `veltro:{env}:aura:{eventHash}`
- **TTL**: 7 days
- **Fallback**: Random preset on generation failure

## Share Functionality

Users can share their aura with pre-filled text:
```
"My Veltro aura is [AURA_NAME] ✨"
```

Uses native Web Share API with clipboard fallback.

## Future Enhancements

- [ ] Aura unlocks tied to XP system
- [ ] Seasonal/limited edition auras
- [ ] Aura marketplace (user-to-user trading)
- [ ] Trail particle system variations
- [ ] Sound effects per aura type
- [ ] Aura evolution based on player performance
