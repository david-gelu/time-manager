import "@testing-library/jest-dom/vitest"
import { cleanup } from "@testing-library/react"
import { afterEach, vi } from "vitest"

if (typeof ResizeObserver === "undefined") {
  Object.defineProperty(globalThis, "ResizeObserver", {
    configurable: true,
    value: class implements ResizeObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  })
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})
