import { beforeEach, describe, expect, it, vi } from "vitest"
import type { DailyTasks, Task, WorkSettings } from "@/types"

const apiFetch = vi.hoisted(() => vi.fn())
vi.mock("@/lib/apiClient", () => ({ default: apiFetch }))

import {
  createDailyTask,
  createSubTask,
  deleteDailyTask,
  deleteSubTask,
  duplicateDailyTask,
  getAllDailyTasks,
  updateDailyTask,
  updateSubTask,
  updateSubTaskStatus,
} from "@/lib/dailyTasks"
import {
  countDailysWithStatusCompleted,
  countDailysWithStatusInProgress,
  countDailysWithStatusNew,
  countSubTasksWithStatusCompleted,
  countSubTasksWithStatusInProgress,
  countSubTasksWithStatusNew,
} from "@/lib/stats"
import {
  getAllTasksWithStatusCompleted,
  getAllTasksWithStatusInProgress,
  getAllTasksWithStatusNew,
  getSubTask,
} from "@/lib/sub-tasks"
import {
  addWorkSession,
  deleteWorkSession,
  getPublicHolidays,
  getWorkSessions,
  getWorkSettings,
  saveWorkSettings,
  updateWorkSession,
} from "@/lib/workLog"
import { addDays, cn, dateKey, normalizeCalendarValue, parseKey, toLocalISOString } from "@/lib/utils"

const dailyTask = { _id: "task-1" } as DailyTasks
const subTask = { task_name: "Subtask" } as Task

describe("daily task API functions", () => {
  beforeEach(() => apiFetch.mockReset())

  it("uses the expected endpoints and payloads", async () => {
    apiFetch.mockResolvedValue({})

    await getAllDailyTasks()
    await createDailyTask(dailyTask)
    await duplicateDailyTask(dailyTask)
    await updateDailyTask("task-1", dailyTask)
    await deleteDailyTask("task-1")
    await createSubTask(subTask, "parent-1")
    await updateSubTask("sub-1", subTask)
    await updateSubTaskStatus("sub-1", "completed")
    await deleteSubTask("sub-1")

    expect(apiFetch.mock.calls).toEqual([
      ["/daily-tasks", { method: "GET" }],
      ["/daily-tasks/add-task", { method: "POST", body: JSON.stringify(dailyTask) }],
      ["/daily-tasks/duplicate-task", { method: "POST", body: JSON.stringify({ taskData: dailyTask }) }],
      ["/daily-tasks/edit-task", { method: "POST", body: JSON.stringify({ taskId: "task-1", taskData: dailyTask }) }],
      ["/daily-tasks/delete-task", { method: "POST", body: JSON.stringify({ taskId: "task-1" }) }],
      ["/daily-tasks/add-sub-task", { method: "POST", body: JSON.stringify({ parentTaskId: "parent-1", taskData: subTask }) }],
      ["/daily-tasks/edit-sub-task", { method: "POST", body: JSON.stringify({ subTaskId: "sub-1", taskData: subTask }) }],
      ["/daily-tasks/update-sub-task-status", { method: "POST", body: JSON.stringify({ subTaskId: "sub-1", newStatus: "completed" }) }],
      ["/daily-tasks/delete-sub-task", { method: "POST", body: JSON.stringify({ subTaskId: "sub-1" }) }],
    ])
  })
})

describe("statistics and subtask API functions", () => {
  beforeEach(() => apiFetch.mockReset())

  it("requests every statistics endpoint", async () => {
    apiFetch.mockResolvedValue(3)

    await expect(countDailysWithStatusNew()).resolves.toBe(3)
    await expect(countDailysWithStatusInProgress()).resolves.toBe(3)
    await expect(countDailysWithStatusCompleted()).resolves.toBe(3)
    await expect(countSubTasksWithStatusNew()).resolves.toBe(3)
    await expect(countSubTasksWithStatusInProgress()).resolves.toBe(3)
    await expect(countSubTasksWithStatusCompleted()).resolves.toBe(3)

    expect(apiFetch.mock.calls.map(([url]) => url)).toEqual([
      "/stats/count-daily-status-new",
      "/stats/count-daily-status-in-progress",
      "/stats/count-daily-status-completed",
      "/stats/count-subtasks-status-new",
      "/stats/count-subtasks-status-in-progress",
      "/stats/count-subtasks-status-completed",
    ])
  })

  it("encodes search terms and retrieves subtasks", async () => {
    apiFetch.mockResolvedValue([])

    await getSubTask("sub 1")
    await getAllTasksWithStatusNew("a & b")
    await getAllTasksWithStatusInProgress()
    await getAllTasksWithStatusCompleted("done")

    expect(apiFetch.mock.calls.map(([url]) => url)).toEqual([
      "/sub-tasks/sub 1",
      "/sub-tasks/all-status-new?search=a%20%26%20b",
      "/sub-tasks/all-status-in-progress?search=",
      "/sub-tasks/all-status-completed?search=done",
    ])
  })
})

describe("work log API functions", () => {
  beforeEach(() => {
    apiFetch.mockReset()
    vi.stubGlobal("fetch", vi.fn())
  })

  it("uses the expected work session and settings endpoints", async () => {
    apiFetch.mockResolvedValue({})
    const settings: WorkSettings = { year: 2026, workingDaysOverride: 220 }

    await getWorkSessions(2026)
    await addWorkSession({ startDate: "start", endDate: "end" })
    await updateWorkSession({ sessionId: "id", startDate: "start", endDate: "end" })
    await deleteWorkSession("id")
    await getWorkSettings(2026)
    await saveWorkSettings(settings)

    expect(apiFetch.mock.calls.map(([url]) => url)).toEqual([
      "/work-sessions?year=2026",
      "/add-work-session",
      "/update-work-session",
      "/delete-work-session/id",
      "/work-settings?year=2026",
      "/save-work-settings",
    ])
  })

  it("keeps public holidays, resolves names, and expands date ranges", async () => {
    vi.mocked(fetch).mockResolvedValue({
      ok: true,
      json: async () => [
        { type: "Public", startDate: "2026-01-01", endDate: "2026-01-02", name: [{ language: "RO", text: "Anul Nou" }] },
        { type: "Public", startDate: "2026-03-01", endDate: "", name: [{ language: "EN", text: "Holiday" }] },
        { type: "Public", startDate: "2026-06-01", endDate: "2026-06-01", name: [] },
        { type: "School", startDate: "2026-05-01", endDate: "2026-05-02", name: [] },
      ],
    } as Response)

    await expect(getPublicHolidays(2026)).resolves.toEqual([
      { date: "2026-01-01", name: "Anul Nou" },
      { date: "2026-01-02", name: "Anul Nou" },
      { date: "2026-03-01", name: "Holiday" },
      { date: "2026-06-01", name: "Sărbătoare" },
    ])
    expect(fetch).toHaveBeenCalledWith(
      expect.stringContaining("validFrom=2026-01-01"),
      { headers: { accept: "application/json" } }
    )
  })

  it("reports public holiday request failures", async () => {
    vi.mocked(fetch).mockResolvedValue({ ok: false, status: 503 } as Response)
    await expect(getPublicHolidays(2026)).rejects.toThrow("OpenHolidays error 503")
  })
})

describe("shared utilities", () => {
  it("merges class names and handles calendar values", () => {
    expect(cn("p-2", false && "hidden", "p-4")).toBe("p-4")
    expect(normalizeCalendarValue(null)).toBeNull()
    const date = new Date(2026, 0, 1)
    expect(normalizeCalendarValue(date)).toBe(date)
    expect(normalizeCalendarValue([])).toBeNull()
    expect(normalizeCalendarValue([null, date])).toBe(date)
    expect(normalizeCalendarValue([date, new Date(2026, 0, 2)])).toHaveLength(2)
    expect(normalizeCalendarValue("2026-01-01")).toBeNull()
  })

  it("works with local date keys and ISO timestamps", () => {
    const date = parseKey("2026-01-02")
    expect(dateKey(date)).toBe("2026-01-02")
    expect(dateKey(addDays(date, 1))).toBe("2026-01-03")
    expect(dateKey(addDays(date, -1))).toBe("2026-01-01")
    expect(toLocalISOString(new Date(2026, 0, 2, 9, 5))).toBe("2026-01-02T09:05:00")
  })
})
