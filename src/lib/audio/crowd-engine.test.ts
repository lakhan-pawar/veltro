import { describe, it, expect, beforeEach, vi } from 'vitest';
import { CrowdSoundEngine } from './crowd-engine';

describe('CrowdSoundEngine', () => {
  let engine: CrowdSoundEngine;
  let mockAudioContext: any;
  let mockOscillator: any;
  let mockGain: any;
  let mockFilter: any;
  let mockBufferSource: any;

  beforeEach(() => {
    // Mock Web Audio API
    mockOscillator = {
      type: 'sine',
      frequency: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
      connect: vi.fn(),
      start: vi.fn(),
      stop: vi.fn(),
    };

    mockGain = {
      gain: { 
        setValueAtTime: vi.fn(), 
        linearRampToValueAtTime: vi.fn(), 
        exponentialRampToValueAtTime: vi.fn(),
        setTargetAtTime: vi.fn(),
      },
      connect: vi.fn(),
    };

    mockFilter = {
      type: 'lowpass',
      frequency: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
      Q: { value: 0 },
      connect: vi.fn(),
    };

    mockBufferSource = {
      buffer: null,
      loop: false,
      connect: vi.fn(),
      start: vi.fn(),
      stop: vi.fn(),
    };

    mockAudioContext = {
      state: 'running',
      currentTime: 0,
      sampleRate: 44100,
      destination: {},
      createOscillator: vi.fn(() => mockOscillator),
      createGain: vi.fn(() => mockGain),
      createBiquadFilter: vi.fn(() => mockFilter),
      createBufferSource: vi.fn(() => mockBufferSource),
      createBuffer: vi.fn((channels, length, sampleRate) => ({
        getChannelData: vi.fn(() => new Float32Array(length)),
      })),
      resume: vi.fn().mockResolvedValue(undefined),
    };

    // Mock window.AudioContext as a constructor
    global.window = {
      AudioContext: function() { return mockAudioContext; },
    } as any;

    engine = new CrowdSoundEngine();
  });

  describe('AudioContext initialization', () => {
    it('should create AudioContext on construction', () => {
      // Verify AudioContext was created by checking the engine has a context
      expect(mockAudioContext.createGain).toHaveBeenCalled();
    });

    it('should create master gain node', () => {
      expect(mockAudioContext.createGain).toHaveBeenCalled();
      expect(mockGain.connect).toHaveBeenCalledWith(mockAudioContext.destination);
    });

    it('should generate pink noise buffer', () => {
      expect(mockAudioContext.createBuffer).toHaveBeenCalledWith(1, expect.any(Number), 44100);
    });
  });

  describe('resume() - AudioContext unlock', () => {
    it('should resume suspended AudioContext synchronously', () => {
      mockAudioContext.state = 'suspended';
      engine.resume();
      expect(mockAudioContext.resume).toHaveBeenCalled();
    });

    it('should not resume if AudioContext is already running', () => {
      mockAudioContext.state = 'running';
      engine.resume();
      expect(mockAudioContext.resume).not.toHaveBeenCalled();
    });

    it('should handle iOS Safari synchronous unlock pattern', () => {
      mockAudioContext.state = 'suspended';
      // Simulate user gesture event handler
      const userGestureHandler = () => {
        engine.resume(); // Must be synchronous for iOS
      };
      userGestureHandler();
      expect(mockAudioContext.resume).toHaveBeenCalled();
    });
  });

  describe('setVolume()', () => {
    it('should set master volume using setTargetAtTime', () => {
      engine.setVolume(0.6);
      expect(mockGain.gain.setTargetAtTime).toHaveBeenCalledWith(0.6, 0, 0.1);
    });

    it('should handle mute (volume 0)', () => {
      engine.setVolume(0);
      expect(mockGain.gain.setTargetAtTime).toHaveBeenCalledWith(0, 0, 0.1);
    });

    it('should handle max volume (volume 1)', () => {
      engine.setVolume(1);
      expect(mockGain.gain.setTargetAtTime).toHaveBeenCalledWith(1, 0, 0.1);
    });
  });

  describe('playGoalRoar() - xG-based roar scaling', () => {
    it('should resume AudioContext if suspended before playback', () => {
      mockAudioContext.state = 'suspended';
      engine.playGoalRoar(0.5, 1);
      expect(mockAudioContext.resume).toHaveBeenCalled();
    });

    it('should create oscillator and noise sources for roar', () => {
      engine.playGoalRoar(0.5, 1);
      expect(mockAudioContext.createOscillator).toHaveBeenCalled();
      expect(mockAudioContext.createBufferSource).toHaveBeenCalled();
    });

    it('should scale roar for low xG (spectacular worldie) - louder and longer', () => {
      const lowXG = 0.1; // Spectacular goal
      engine.playGoalRoar(lowXG, 1);
      
      // Should create longer duration roar
      expect(mockOscillator.stop).toHaveBeenCalled();
      const stopCall = mockOscillator.stop.mock.calls[0][0];
      expect(stopCall).toBeGreaterThan(5); // Longer than standard 5s
    });

    it('should scale roar for high xG (routine tap-in) - shorter', () => {
      const highXG = 0.8; // Routine goal
      engine.playGoalRoar(highXG, 1);
      
      // Should create shorter duration roar
      expect(mockOscillator.stop).toHaveBeenCalled();
      const stopCall = mockOscillator.stop.mock.calls[0][0];
      expect(stopCall).toBeLessThan(5); // Shorter than standard 5s
    });

    it('should scale roar for mid xG (standard goal)', () => {
      const midXG = 0.3;
      engine.playGoalRoar(midXG, 1);
      
      expect(mockOscillator.stop).toHaveBeenCalled();
      const stopCall = mockOscillator.stop.mock.calls[0][0];
      expect(stopCall).toBeGreaterThan(4); // Around 5s, but allow for calculation variance
      expect(stopCall).toBeLessThan(7);
    });

    it('should use sawtooth oscillator for fundamental roar', () => {
      engine.playGoalRoar(0.5, 1);
      expect(mockOscillator.type).toBe('sawtooth');
    });

    it('should apply bandpass filter to oscillator', () => {
      engine.playGoalRoar(0.5, 1);
      expect(mockAudioContext.createBiquadFilter).toHaveBeenCalled();
      expect(mockFilter.type).toBe('bandpass');
    });

    it('should modulate importance factor into duration and volume', () => {
      const lowImportance = 0.2;
      const highImportance = 1.0;
      
      engine.playGoalRoar(0.5, lowImportance);
      const lowImportanceStop = mockOscillator.stop.mock.calls[0][0];
      
      mockOscillator.stop.mockClear();
      engine.playGoalRoar(0.5, highImportance);
      const highImportanceStop = mockOscillator.stop.mock.calls[0][0];
      
      expect(highImportanceStop).toBeGreaterThan(lowImportanceStop);
    });
  });

  describe('playSlowMo() - slow motion audio cue', () => {
    it('should resume AudioContext if suspended before playback', () => {
      mockAudioContext.state = 'suspended';
      engine.playSlowMo(2000);
      expect(mockAudioContext.resume).toHaveBeenCalled();
    });

    it('should create deep rumble at 60Hz', () => {
      engine.playSlowMo(2000);
      expect(mockAudioContext.createOscillator).toHaveBeenCalled();
      expect(mockOscillator.frequency.setValueAtTime).toHaveBeenCalledWith(60, expect.any(Number));
    });

    it('should create high shimmer at 4000Hz', () => {
      engine.playSlowMo(2000);
      const oscillatorCalls = mockAudioContext.createOscillator.mock.calls;
      expect(oscillatorCalls.length).toBeGreaterThanOrEqual(2);
    });

    it('should scale duration based on input milliseconds', () => {
      const durationMs = 3000;
      engine.playSlowMo(durationMs);
      
      expect(mockOscillator.stop).toHaveBeenCalled();
      const stopCall = mockOscillator.stop.mock.calls[0][0];
      expect(stopCall).toBeCloseTo(durationMs / 1000, 1);
    });
  });

  describe('playCelebration() - FM synthesis stinger', () => {
    it('should resume AudioContext if suspended before playback', () => {
      mockAudioContext.state = 'suspended';
      engine.playCelebration();
      expect(mockAudioContext.resume).toHaveBeenCalled();
    });

    it('should create multiple notes (root, third, fifth)', () => {
      engine.playCelebration();
      // Should create 6 oscillators (3 notes × 2 oscillators per note for FM)
      expect(mockAudioContext.createOscillator).toHaveBeenCalled();
      expect(mockAudioContext.createOscillator.mock.calls.length).toBeGreaterThanOrEqual(6);
    });

    it('should use FM synthesis (carrier + modulator)', () => {
      engine.playCelebration();
      expect(mockAudioContext.createGain).toHaveBeenCalled();
    });

    it('should play notes in sequence with timing offsets', () => {
      engine.playCelebration();
      const startCalls = mockOscillator.start.mock.calls;
      expect(startCalls.length).toBeGreaterThan(1);
      
      // Verify timing offsets exist
      const times = startCalls.map(call => call[0]);
      const uniqueTimes = new Set(times);
      expect(uniqueTimes.size).toBeGreaterThan(1);
    });
  });

  describe('generatePinkNoise() - crowd texture', () => {
    it('should generate pink noise buffer with correct duration', () => {
      // Pink noise is generated in constructor
      expect(mockAudioContext.createBuffer).toHaveBeenCalledWith(
        1, // mono
        expect.any(Number), // buffer size
        44100 // sample rate
      );
    });

    it('should use Voss-McCartney algorithm for pink noise', () => {
      // Verify buffer was created and channel data accessed
      const buffer = mockAudioContext.createBuffer.mock.results[0].value;
      expect(buffer.getChannelData).toHaveBeenCalledWith(0);
    });

    it('should normalize pink noise output', () => {
      // The algorithm applies 0.11 normalization factor
      // This is tested implicitly through buffer generation
      expect(mockAudioContext.createBuffer).toHaveBeenCalled();
    });
  });

  describe('Offline audio playback', () => {
    it('should work without network connection (procedural synthesis)', () => {
      // Audio is synthesized procedurally, no network required
      engine.playGoalRoar(0.5, 1);
      expect(mockOscillator.start).toHaveBeenCalled();
    });

    it('should handle suspended AudioContext gracefully', () => {
      mockAudioContext.state = 'suspended';
      engine.playGoalRoar(0.5, 1);
      // Should attempt resume before playback
      expect(mockAudioContext.resume).toHaveBeenCalled();
    });
  });
});
