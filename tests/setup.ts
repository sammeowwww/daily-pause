import '@testing-library/jest-dom/vitest'
import 'fake-indexeddb/auto'

// jsdom has no layout engine; ProseMirror measures ranges when restoring focus.
Object.defineProperties(Range.prototype, {
  getClientRects: { configurable: true, value: () => [] },
  getBoundingClientRect: { configurable: true, value: () => new DOMRect() },
})

Object.defineProperty(globalThis, 'crypto', {
  value: {
    ...globalThis.crypto,
    randomUUID: () => '00000000-0000-4000-8000-000000000001',
  },
  configurable: true,
})
