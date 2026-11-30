import { beforeEach, describe, expect, it, vi } from "vitest"
import type { DailyTasks, Task, WorkSettings } from "@/types"

const mocks = vi.hoisted(() => ({
  auth: { currentUser: null as null | { getIdToken: () => Promise<string> } },
  invalidateQueries: vi.fn(),
  useQuery: vi.fn((options: unknown) => options),
  useMutation: vi.fn((options: unknown) => options),
  api: {
    createDailyTask: vi.fn(),
    createSubTask: vi.fn(),
    updateDailyTask: vi.fn(),
    updateSubTask: vi.fn(),
    deleteDailyTask: vi.fn(),
    deleteSubTask: vi.fn(),
    duplicateDailyTask: vi.fn(),
    updateSubTaskStatus: vi.fn(),
    getAllTasksWithStatusCompleted: vi.fn(),
    getAllTasksWithStatusInProgress: vi.fn(),
    getAllTasksWithStatusNew: vi.fn(),
    getSubTask: vi.fn(),
    countDailysWithStatusCompleted: vi.fn(),
    countDailysWithStatusInProgress: vi.fn(),
    countDailysWithStatusNew: vi.fn(),
    countSubTasksWithStatusCompleted: vi.fn(),
    countSubTasksWithStatusInProgress: vi.fn(),
    countSubTasksWithStatusNew: vi.fn(),
  },
}))

vi.mock("@/lib/firebase", () => ({ auth: mocks.auth }))
vi.mock("@tanstack/react-query", () => ({
  keepPreviousData: "previous",
  useQuery: mocks.useQuery,
  useMutation: mocks.useMutation,
  useQueryClient: () => ({ invalidateQueries: mocks.invalidateQueries }),
}))
vi.mock("@/lib/dailyTasks", () => ({
  createDailyTask: mocks.api.createDailyTask,
  createSubTask: mocks.api.createSubTask,
  updateDailyTask: mocks.api.updateDailyTask,
  updateSubTask: mocks.api.updateSubTask,
  deleteDailyTask: mocks.api.deleteDailyTask,
  deleteSubTask: mocks.api.deleteSubTask,
  duplicateDailyTask: mocks.api.duplicateDailyTask,
  updateSubTaskStatus: mocks.api.updateSubTaskStatus,
}))
vi.mock("@/lib/sub-tasks", () => ({
  getAllTasksWithStatusCompleted: mocks.api.getAllTasksWithStatusCompleted,
  getAllTasksWithStatusInProgress: mocks.api.getAllTasksWithStatusInProgress,
  getAllTasksWithStatusNew: mocks.api.getAllTasksWithStatusNew,
  getSubTask: mocks.api.getSubTask,
}))
vi.mock("@/lib/stats", () => ({
  countDailysWithStatusCompleted: mocks.api.countDailysWithStatusCompleted,
  countDailysWithStatusInProgress: mocks.api.countDailysWithStatusInProgress,
  countDailysWithStatusNew: mocks.api.countDailysWithStatusNew,
  countSubTasksWithStatusCompleted: mocks.api.countSubTasksWithStatusCompleted,
  countSubTasksWithStatusInProgress: mocks.api.countSubTasksWithStatusInProgress,
  countSubTasksWithStatusNew: mocks.api.countSubTasksWithStatusNew,
}))

import {
  useAllDailyTasks,
  useAllTasksWithStatusCompleted,
  useAllTasksWithStatusInProgress,
  useAllTasksWithStatusNew,
  useCountDailysWithStatusCompleted,
  useCountDailysWithStatusInProgress,
  useCountDailysWithStatusNew,
  useCountSubTasksWithStatusCompleted,
  useCountSubTasksWithStatusInProgress,
  useCountSubTasksWithStatusNew,
  useCreateDailyTask,
  useCreateSubTask,
  useDeleteSubTask,
  useDeleteTask,
  useDuplicateDailyTask,
  useEditSubTask,
  useEditTask,
  useGetSubTask,
  useUpdateSubTaskStatus,
} from "@/lib/queries"

type QueryDefinition<T = unknown> = {
  queryFn: () => Promise<T>
  queryKey: unknown[]
  enabled?: boolean
}

type MutationDefinition<T = unknown> = {
  mutationFn: (input: T) => unknown
  onSuccess: () => void
}

const query = <T>(definition: unknown) => definition as QueryDefinition<T>
const mutation = <T>(definition: unknown) => definition as MutationDefinition<T>

describe("daily task queries", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.auth.currentUser = { getIdToken: vi.fn().mockResolvedValue("token") }
  })

  it("requests and parses tasks with optional encoded search", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      text: vi.fn().mockResolvedValue('[{"name":"Plan"}]'),
    })
    vi.stubGlobal("fetch", fetchMock)
    const definition = query<DailyTasks[]>(useAllDailyTasks("a & b"))

    await expect(definition.queryFn()).resolves.toEqual([{ name: "Plan" }])
    expect(definition.enabled).toBe(true)
    expect(definition.queryKey).toEqual(["allDailyTasks", "a & b"])
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/daily-tasks?search=a%20%26%20b",
      expect.any(Object)
    )
  })

  it("requires authentication and handles empty and invalid API responses", async () => {
    mocks.auth.currentUser = null
    await expect(query(useAllDailyTasks()).queryFn()).rejects.toThrow("Not authenticated")

    mocks.auth.currentUser = { getIdToken: vi.fn().mockResolvedValue("token") }
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({ ok: true, text: vi.fn().mockResolvedValue("") })
      .mockResolvedValueOnce({ ok: false, status: 400, text: vi.fn().mockResolvedValue('{"error":"Bad request"}') })
      .mockResolvedValueOnce({ ok: false, status: 500, text: vi.fn().mockResolvedValue('{"message":"Unavailable"}') })
      .mockResolvedValueOnce({ ok: false, status: 502, text: vi.fn().mockResolvedValue("not json") })
    vi.stubGlobal("fetch", fetchMock)

    await expect(query(useAllDailyTasks()).queryFn()).resolves.toEqual([])
    await expect(query(useAllDailyTasks()).queryFn()).rejects.toThrow("Bad request")
    await expect(query(useAllDailyTasks()).queryFn()).rejects.toThrow("Unavailable")
    await expect(query(useAllDailyTasks()).queryFn()).rejects.toThrow("API error 502")
  })
})

describe("task mutation hooks", () => {
  beforeEach(() => vi.clearAllMocks())

  it.each([
    ["create", useCreateDailyTask, "createDailyTask", { name: "Task" }],
    ["duplicate", useDuplicateDailyTask, "duplicateDailyTask", { name: "Task" }],
    ["edit", useEditTask, "updateDailyTask", { parentTaskId: "p1", task: { name: "Task" } }],
    ["delete", useDeleteTask, "deleteDailyTask", { parentTaskId: "p1" }],
    ["create subtask", useCreateSubTask, "createSubTask", { parentTaskId: "p1", task: { task_name: "Sub" } }],
    ["edit subtask", useEditSubTask, "updateSubTask", { subTaskId: "s1", subTask: { task_name: "Sub" } }],
    ["change subtask status", useUpdateSubTaskStatus, "updateSubTaskStatus", { subTaskId: "s1", newStatus: "completed" }],
    ["delete subtask", useDeleteSubTask, "deleteSubTask", { subTaskId: "s1" }],
  ] as const)("runs the %s mutation and invalidates daily task data", async (_label, hook, apiName, payload) => {
    const definition = mutation(hook())
    await definition.mutationFn(payload)
    definition.onSuccess()

    expect(mocks.api[apiName]).toHaveBeenCalled()
    expect(mocks.invalidateQueries).toHaveBeenCalledWith({ queryKey: ["allDailyTasks"] })
  })
})

describe("Kanban and dashboard queries", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.auth.currentUser = { getIdToken: vi.fn().mockResolvedValue("token") }
  })

  it("configures subtask and status queries with their selected filters", () => {
    const definitions = [
      query(useGetSubTask("sub-1")),
      query(useAllTasksWithStatusNew("new")),
      query(useAllTasksWithStatusInProgress("active")),
      query(useAllTasksWithStatusCompleted("done")),
      query(useCountDailysWithStatusNew()),
      query(useCountDailysWithStatusInProgress()),
      query(useCountDailysWithStatusCompleted()),
      query(useCountSubTasksWithStatusNew()),
      query(useCountSubTasksWithStatusInProgress()),
      query(useCountSubTasksWithStatusCompleted()),
    ]

    expect(definitions.map(({ queryKey }) => queryKey)).toEqual([
      ["getSubTask", "sub-1"],
      ["allTasksWithStatusNew", "new"],
      ["allTasksWithStatusInProgress", "active"],
      ["allTasksWithStatusCompleted", "done"],
      ["countDailysWithStatusNew"],
      ["countDailysWithStatusInProgress"],
      ["countDailysWithStatusCompleted"],
      ["countSubTasksWithStatusNew"],
      ["countSubTasksWithStatusInProgress"],
      ["countSubTasksWithStatusCompleted"],
    ])
    expect(definitions.every(({ enabled }) => enabled)).toBe(true)
  })

  it("executes every query function", async () => {
    mocks.api.getSubTask.mockResolvedValue({ task_name: "Subtask" })
    mocks.api.getAllTasksWithStatusNew.mockResolvedValue([])
    mocks.api.getAllTasksWithStatusInProgress.mockResolvedValue([])
    mocks.api.getAllTasksWithStatusCompleted.mockResolvedValue([])
    mocks.api.countDailysWithStatusNew.mockResolvedValue(1)
    mocks.api.countDailysWithStatusInProgress.mockResolvedValue(2)
    mocks.api.countDailysWithStatusCompleted.mockResolvedValue(3)
    mocks.api.countSubTasksWithStatusNew.mockResolvedValue(4)
    mocks.api.countSubTasksWithStatusInProgress.mockResolvedValue(5)
    mocks.api.countSubTasksWithStatusCompleted.mockResolvedValue(6)

    const values = await Promise.all([
      query(useGetSubTask("sub-1")).queryFn(),
      query(useAllTasksWithStatusNew("new")).queryFn(),
      query(useAllTasksWithStatusInProgress("active")).queryFn(),
      query(useAllTasksWithStatusCompleted("done")).queryFn(),
      query(useCountDailysWithStatusNew()).queryFn(),
      query(useCountDailysWithStatusInProgress()).queryFn(),
      query(useCountDailysWithStatusCompleted()).queryFn(),
      query(useCountSubTasksWithStatusNew()).queryFn(),
      query(useCountSubTasksWithStatusInProgress()).queryFn(),
      query(useCountSubTasksWithStatusCompleted()).queryFn(),
    ])
    expect(values).toEqual([
      { task_name: "Subtask" }, [], [], [], 1, 2, 3, 4, 5, 6,
    ])
    expect(mocks.api.getAllTasksWithStatusNew).toHaveBeenCalledWith("new")
  })
})
