import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, renderHook, waitFor } from "@testing-library/react"
import type { ReactNode } from "react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import type { WorkSettings } from "@/types"

const workLogMocks = vi.hoisted(() => ({
  addWorkSession: vi.fn(),
  deleteWorkSession: vi.fn(),
  getPublicHolidays: vi.fn(),
  getWorkSessions: vi.fn(),
  getWorkSettings: vi.fn(),
  saveWorkSettings: vi.fn(),
  updateWorkSession: vi.fn(),
}))

vi.mock("@/lib/workLog", () => workLogMocks)

const getIdToken = vi.hoisted(() => vi.fn())
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ getIdToken }) }))

import {
  useAddWorkSession,
  useDeleteWorkSession,
  useGetWorkSessions,
  useGetWorkSettings,
  usePublicHolidays,
  useSaveWorkSettings,
  useUpdateWorkSession,
} from "@/hooks/useWorkLog"
import { useApi } from "@/hooks/useApi"
import { useDebounce } from "@/hooks/useDebounce"
import { useIsMobile } from "@/hooks/use-mobile"
import useTabAlertForTasks from "@/hooks/useTableAlert"
import { Status, type Task } from "@/types"

function createWrapper(queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
})) {
  return {
    queryClient,
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    ),
  }
}

describe("work log query hooks", () => {
  beforeEach(() => vi.clearAllMocks())

  it("loads sessions, settings, and holidays using year-specific queries", async () => {
    workLogMocks.getWorkSessions.mockResolvedValue([{ _id: "s1" }])
    workLogMocks.getWorkSettings.mockResolvedValue({ year: 2026, workingDaysOverride: 220 })
    workLogMocks.getPublicHolidays.mockResolvedValue([{ date: "2026-01-01", name: "Holiday" }])
    const { wrapper } = createWrapper()

    const sessions = renderHook(() => useGetWorkSessions(2026), { wrapper })
    const settings = renderHook(() => useGetWorkSettings(2026), { wrapper })
    const holidays = renderHook(() => usePublicHolidays(2026), { wrapper })

    await waitFor(() => {
      expect(sessions.result.current.data).toEqual([{ _id: "s1" }])
      expect(settings.result.current.data).toEqual({ year: 2026, workingDaysOverride: 220 })
      expect(holidays.result.current.data).toEqual([{ date: "2026-01-01", name: "Holiday" }])
    })
  })

  it.each([
    ["add", useAddWorkSession, workLogMocks.addWorkSession],
    ["update", useUpdateWorkSession, workLogMocks.updateWorkSession],
    ["delete", useDeleteWorkSession, workLogMocks.deleteWorkSession],
  ] as const)("runs the %s mutation and invalidates session queries", async (_name, hook, request) => {
    request.mockResolvedValue({ _id: "s1" })
    const { queryClient, wrapper } = createWrapper()
    const invalidate = vi.spyOn(queryClient, "invalidateQueries")
    const { result } = renderHook(() => hook(), { wrapper })

    await act(async () => {
      await result.current.mutateAsync({ sessionId: "s1" } as never)
    })

    expect(request).toHaveBeenCalled()
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["getWorkSessions"] })
  })

  it("updates the cached settings after saving", async () => {
    const settings: WorkSettings = { year: 2026, workingDaysOverride: 220 }
    workLogMocks.saveWorkSettings.mockResolvedValue(settings)
    const { queryClient, wrapper } = createWrapper()
    const setData = vi.spyOn(queryClient, "setQueryData")
    const { result } = renderHook(() => useSaveWorkSettings(), { wrapper })

    await act(async () => {
      await result.current.mutateAsync(settings)
    })

    expect(setData).toHaveBeenCalledWith(["getWorkSettings", 2026], settings)
  })
})

describe("useDebounce", () => {
  it("updates after the delay and cancels stale timers", () => {
    vi.useFakeTimers()
    const { result, rerender, unmount } = renderHook(
      ({ value }) => useDebounce(value, 300),
      { initialProps: { value: "first" } }
    )

    rerender({ value: "second" })
    act(() => vi.advanceTimersByTime(299))
    expect(result.current).toBe("first")
    act(() => vi.advanceTimersByTime(1))
    expect(result.current).toBe("second")
    rerender({ value: "third" })
    unmount()
    act(() => vi.advanceTimersByTime(300))
    vi.useRealTimers()
  })
})

describe("useApi", () => {
  beforeEach(() => {
    getIdToken.mockReset()
    vi.stubGlobal("fetch", vi.fn())
  })

  it("requires a token before calling protected routes", async () => {
    getIdToken.mockResolvedValue(null)
    const { result } = renderHook(() => useApi())
    await expect(result.current.callProtectedApi()).rejects.toThrow("No token found")
    expect(fetch).not.toHaveBeenCalled()
  })

  it("returns protected API JSON and rejects non-success responses", async () => {
    getIdToken.mockResolvedValue("token")
    vi.mocked(fetch)
      .mockResolvedValueOnce({ ok: true, json: async () => ({ message: "ok" }) } as Response)
      .mockResolvedValueOnce({ ok: false } as Response)
    const { result } = renderHook(() => useApi())

    await expect(result.current.callProtectedApi()).resolves.toEqual({ message: "ok" })
    await expect(result.current.callProtectedApi()).rejects.toThrow("Unauthorized")
  })
})

describe("useIsMobile", () => {
  it("tracks the viewport breakpoint and removes its listener", () => {
    let changeHandler: (() => void) | undefined
    const removeEventListener = vi.fn()
    vi.stubGlobal("matchMedia", vi.fn(() => ({
      addEventListener: vi.fn((_event: string, handler: () => void) => {
        changeHandler = handler
      }),
      removeEventListener,
    })))
    Object.defineProperty(window, "innerWidth", { configurable: true, value: 767 })
    const { result, unmount } = renderHook(() => useIsMobile())
    expect(result.current).toBe(true)

    Object.defineProperty(window, "innerWidth", { configurable: true, value: 768 })
    act(() => changeHandler?.())
    expect(result.current).toBe(false)
    unmount()
    expect(removeEventListener).toHaveBeenCalledWith("change", changeHandler)
  })
})

describe("useTabAlertForTasks", () => {
  it("blinks the document title and favicon for urgent tasks, then restores them", () => {
    vi.useFakeTimers()
    document.title = "Original title"
    const icon = document.createElement("link")
    icon.rel = "icon"
    icon.href = "/original.ico"
    document.head.append(icon)
    const now = Date.now()
    const urgentTask: Task = {
      task_name: "Urgent",
      status: Status.IN_PROGRESS,
      start_date: new Date(now - 95_000).toISOString(),
      end_date: new Date(now + 5_000).toISOString(),
      description: "",
    }

    const { rerender, unmount } = renderHook(
      ({ tasks }: { tasks: Task[] }) => useTabAlertForTasks(tasks),
      { initialProps: { tasks: [urgentTask] } }
    )
    act(() => vi.advanceTimersByTime(1_000))
    expect(document.title).toBe("Task aproape expirat!")
    expect(icon.href).toContain("favicon-alert.ico")
    act(() => vi.advanceTimersByTime(1_000))
    expect(document.title).toBe("Original title")
    expect(icon.href).toContain("vite.svg")

    rerender({ tasks: [{
      ...urgentTask,
      status: Status.COMPLETED,
    }] })
    expect(document.title).toBe("Original title")
    unmount()
    expect(icon.href).toContain("vite.svg")
    icon.remove()
    vi.useRealTimers()
  })

  it("ignores invalid, expired, future, and non-urgent task dates", () => {
    vi.useFakeTimers()
    document.title = "Stable title"
    const now = Date.now()
    const task = (start: string, end: string, status = Status.NEW): Task => ({
      task_name: "Task",
      status,
      start_date: start,
      end_date: end,
      description: "",
    })
    const tasks = [
      task("", ""),
      task("invalid", "invalid"),
      task(new Date(now - 1000).toISOString(), new Date(now - 500).toISOString()),
      task(new Date(now + 1000).toISOString(), new Date(now + 2000).toISOString()),
      task(new Date(now - 1000).toISOString(), new Date(now + 1000).toISOString()),
    ]
    const { unmount } = renderHook(() => useTabAlertForTasks(tasks))
    act(() => vi.advanceTimersByTime(2_000))
    expect(document.title).toBe("Stable title")
    unmount()
    vi.useRealTimers()
  })
})
