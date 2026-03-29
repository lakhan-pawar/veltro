// Vitest setup file for service worker tests
// Mock service worker globals

// Mock IndexedDB
import 'fake-indexeddb/auto';
import { vi } from 'vitest';

// Mock service worker global scope
(global as any).self = global;
(global as any).caches = {
  open: vi.fn(),
  match: vi.fn(),
  delete: vi.fn(),
  keys: vi.fn(),
};

(global as any).clients = {
  claim: vi.fn(),
  matchAll: vi.fn(),
  openWindow: vi.fn(),
};

(global as any).registration = {
  sync: {
    register: vi.fn(),
  },
  showNotification: vi.fn(),
};
