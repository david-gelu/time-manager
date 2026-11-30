import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"
import type { CalendarValue } from "@/components/calendar"
import type { DailyTasks } from "@/types"

const mocks = vi.hoisted(() => ({
  createDailyTask: vi.fn(),
  createSubTask: vi.fn(),
  invalidateQueries: vi.fn(),
}))

vi.mock("@/lib/dailyTasks", () => ({
  createDailyTask: mocks.createDailyTask,
  createSubTask: mocks.createSubTask,
}))
vi.mock("@/components/calendar", () => ({
  default: ({
    value,
    onChange,
  }: {
    value: CalendarValue
    onChange: (value: CalendarValue) => void
  }) => (
    <button type="button" onClick={() => onChange(new Date(2026, 4, 6, 12, 30))}>
      Set date {value instanceof Date ? value.toDateString() : ""}
    </button>
  ),
}))
vi.mock("@tanstack/react-query", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@tanstack/react-query")>()
  return {
    ...actual,
    useQueryClient: () => ({ invalidateQueries: mocks.invalidateQueries }),
  }
})

import AddNewTask from "@/components/add-new-task"
import AddSubTask from "@/components/add-sub-task"
import { Status } from "@/types"

function renderWithQueryClient(child: React.ReactNode) {
  const queryClient = new QueryClient()
  return render(
    <QueryClientProvider client={queryClient}>
      {child}
    </QueryClientProvider>
  )
}

describe("AddNewTask component", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.createDailyTask.mockResolvedValue({})
  })

  it("validates fields and creates a task with the selected date", async () => {
    const user = userEvent.setup()
    renderWithQueryClient(<AddNewTask />)
    await user.click(screen.getByRole("button", { name: "Add Daily Task" }))

    await user.click(screen.getByRole("button", { name: "Save changes" }))
    expect(await screen.findByText("Task name is required")).toBeInTheDocument()
    expect(screen.getByText("Task description is required")).toBeInTheDocument()

    await user.type(screen.getByPlaceholderText("New task to do"), "Plan")
    await user.type(screen.getByPlaceholderText("Details about the task"), "Prepare release")
    await user.click(screen.getByRole("button", { name: /Set date/ }))
    await user.click(screen.getByRole("button", { name: "Save changes" }))

    await waitFor(() => expect(mocks.createDailyTask).toHaveBeenCalledWith(expect.objectContaining({
      name: "Plan",
      description: "Prepare release",
      date: new Date(2026, 4, 6, 12, 30).toISOString(),
      status: Status.NEW,
      tasks: [],
    })))
    expect(mocks.invalidateQueries).toHaveBeenCalledWith({ queryKey: ["allDailyTasks"] })
  })

  it("closes when cancelled and logs request errors", async () => {
    const user = userEvent.setup()
    const error = vi.spyOn(console, "error").mockImplementation(() => {})
    mocks.createDailyTask.mockRejectedValue(new Error("network"))
    renderWithQueryClient(<AddNewTask />)
    await user.click(screen.getByRole("button", { name: "Add Daily Task" }))
    await user.type(screen.getByPlaceholderText("New task to do"), "Plan")
    await user.type(screen.getByPlaceholderText("Details about the task"), "Details")
    await user.click(screen.getByRole("button", { name: "Save changes" }))
    await waitFor(() => expect(error).toHaveBeenCalled())

    await user.click(screen.getByRole("button", { name: "Cancel" }))
    await waitFor(() => expect(screen.queryByText("Fill in the details below to create a new task."))
      .not.toBeInTheDocument())
    error.mockRestore()
  })
})

describe("AddSubTask component", () => {
  const onOpenChange = vi.fn()
  const parent = {
    _id: "parent-1",
    name: "Parent task",
    date: "2026-05-06",
    status: Status.NEW,
    description: "Parent details",
    tasks: [],
  } as DailyTasks

  beforeEach(() => {
    vi.clearAllMocks()
    mocks.createSubTask.mockResolvedValue({})
  })

  it("adds a subtask with checklist items and normalized local dates", async () => {
    const user = userEvent.setup()
    renderWithQueryClient(<AddSubTask open onOpenChange={onOpenChange} task={parent} />)

    expect(screen.getByText("Add Subtask for Parent task")).toBeInTheDocument()
    await user.type(screen.getByPlaceholderText("New task to do"), "Write tests")
    await user.type(screen.getByPlaceholderText("Details about the task"), "Cover the component")
    await user.click(screen.getByRole("button", { name: /Add checklist item/ }))
    await user.type(screen.getByPlaceholderText("Enter item description..."), "Test success")
    await user.click(screen.getAllByRole("button", { name: /Set date/ })[0])
    await user.click(screen.getByRole("button", { name: "Save changes" }))

    await waitFor(() => expect(mocks.createSubTask).toHaveBeenCalledWith(expect.objectContaining({
      task_name: "Write tests",
      description: "Cover the component",
      status: Status.NEW,
      checklist: [{ label: "Test success", checked: false }],
    }), "parent-1"))
    expect(mocks.invalidateQueries).toHaveBeenCalledWith({ queryKey: ["allDailyTasks"] })
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it("validates blank checklist entries and displays API errors", async () => {
    const user = userEvent.setup()
    const error = vi.spyOn(console, "error").mockImplementation(() => {})
    mocks.createSubTask.mockRejectedValue(new Error("Could not save"))
    renderWithQueryClient(<AddSubTask open onOpenChange={onOpenChange} task={parent} />)

    await user.type(screen.getByPlaceholderText("New task to do"), "Write tests")
    await user.type(screen.getByPlaceholderText("Details about the task"), "Cover component")
    await user.click(screen.getByRole("button", { name: /Add checklist item/ }))
    await user.click(screen.getByRole("button", { name: "Save changes" }))
    expect(mocks.createSubTask).not.toHaveBeenCalled()

    await user.type(screen.getByPlaceholderText("Enter item description..."), "Nonempty")
    await user.click(screen.getByRole("button", { name: "Save changes" }))
    expect(await screen.findByText("Could not save")).toBeInTheDocument()
    expect(error).toHaveBeenCalled()
    error.mockRestore()
  })

  it("closes the dialog without submitting", () => {
    renderWithQueryClient(<AddSubTask open onOpenChange={onOpenChange} task={parent} />)
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }))
    expect(onOpenChange).toHaveBeenCalledWith(false)
    expect(mocks.createSubTask).not.toHaveBeenCalled()
  })
})
