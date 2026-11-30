import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen } from "@testing-library/react"
import type { ReactNode } from "react"
import { MemoryRouter, Route, Routes } from "react-router"
import { beforeEach, describe, expect, it, vi } from "vitest"

const mocks = vi.hoisted(() => ({
  useAllDailyTasks: vi.fn(),
  useAllTasksWithStatusNew: vi.fn(),
  useAllTasksWithStatusInProgress: vi.fn(),
  useAllTasksWithStatusCompleted: vi.fn(),
  useCountDailysWithStatusNew: vi.fn(),
  useCountDailysWithStatusInProgress: vi.fn(),
  useCountDailysWithStatusCompleted: vi.fn(),
  useCountSubTasksWithStatusNew: vi.fn(),
  useCountSubTasksWithStatusInProgress: vi.fn(),
  useCountSubTasksWithStatusCompleted: vi.fn(),
  useGetWorkSessions: vi.fn(),
  useGetWorkSettings: vi.fn(),
  usePublicHolidays: vi.fn(),
  useAddWorkSession: vi.fn(),
  useUpdateWorkSession: vi.fn(),
  useDeleteWorkSession: vi.fn(),
  useSaveWorkSettings: vi.fn(),
  useAuth: vi.fn(),
}))

vi.mock("@/lib/queries", () => ({
  useAllDailyTasks: mocks.useAllDailyTasks,
  useAllTasksWithStatusNew: mocks.useAllTasksWithStatusNew,
  useAllTasksWithStatusInProgress: mocks.useAllTasksWithStatusInProgress,
  useAllTasksWithStatusCompleted: mocks.useAllTasksWithStatusCompleted,
  useCountDailysWithStatusNew: mocks.useCountDailysWithStatusNew,
  useCountDailysWithStatusInProgress: mocks.useCountDailysWithStatusInProgress,
  useCountDailysWithStatusCompleted: mocks.useCountDailysWithStatusCompleted,
  useCountSubTasksWithStatusNew: mocks.useCountSubTasksWithStatusNew,
  useCountSubTasksWithStatusInProgress: mocks.useCountSubTasksWithStatusInProgress,
  useCountSubTasksWithStatusCompleted: mocks.useCountSubTasksWithStatusCompleted,
}))

vi.mock("@/hooks/useWorkLog", () => ({
  useGetWorkSessions: mocks.useGetWorkSessions,
  useGetWorkSettings: mocks.useGetWorkSettings,
  usePublicHolidays: mocks.usePublicHolidays,
  useAddWorkSession: mocks.useAddWorkSession,
  useUpdateWorkSession: mocks.useUpdateWorkSession,
  useDeleteWorkSession: mocks.useDeleteWorkSession,
  useSaveWorkSettings: mocks.useSaveWorkSettings,
}))

vi.mock("@/contexts/AuthContext", () => ({
  useAuth: mocks.useAuth,
}))

vi.mock("@/lib/firebase", () => ({
  auth: { currentUser: null },
  googleProvider: {},
}))

vi.mock("@/lib/dailyTasks", () => ({
  deleteDailyTask: vi.fn(),
  duplicateDailyTask: vi.fn(),
  deleteSubTask: vi.fn(),
  updateSubTaskStatus: vi.fn(),
}))

vi.mock("@/components/add-new-task", () => ({
  default: () => <button type="button">Add Daily Task</button>,
}))

vi.mock("@/components/add-sub-task", () => ({
  default: () => null,
}))

vi.mock("@/components/edit-tasks", () => ({
  default: () => null,
}))

vi.mock("@/components/calendar", () => ({
  default: ({ desc }: { desc?: string }) => <div data-testid="calendar">{desc}</div>,
}))

vi.mock("@/components/table/table", () => ({
  default: () => <div data-testid="daily-task-table">Task table</div>,
}))

vi.mock("@/components/sub-task-details", () => ({
  SubTaskDetails: () => <button type="button">View subtask details</button>,
}))

vi.mock("@/components/ui/resizable", () => ({
  ResizablePanelGroup: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  ResizablePanel: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  ResizableHandle: () => <div data-testid="resize-handle" />,
}))

vi.mock("@/components/ui/chart", () => ({
  ChartContainer: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  ChartTooltip: () => null,
  ChartTooltipContent: () => null,
}))

vi.mock("recharts", () => {
  const Chart = ({ children }: { children?: ReactNode }) => <div>{children}</div>
  const Shape = () => null

  return {
    Bar: Shape,
    BarChart: Chart,
    Cell: Shape,
    Pie: Chart,
    PieChart: Chart,
    XAxis: Shape,
    YAxis: Shape,
  }
})

vi.mock("firebase/auth", () => ({
  sendEmailVerification: vi.fn(),
  updateProfile: vi.fn(),
}))

import LandingPage from "@/components/pages/landing-page"
import CalendarPage from "@/components/pages/calendar-page"
import TimeConverter from "@/components/pages/time-zone"
import DailyTasks from "@/components/pages/daily-tasks"
import KanbanBoard from "@/components/pages/kanban-board"
import DashBoard from "@/components/pages/dashboard"
import WorkHoursPage from "@/components/pages/work-days"
import { UserDashboard } from "@/components/auth/UserDashboard"
import { ProtectedRoute } from "@/components/auth/ProtectedRoute"

function renderPage(page: ReactNode) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })

  return render(
    <QueryClientProvider client={queryClient}>
      {page}
    </QueryClientProvider>
  )
}

function renderProtectedPage(path: string, page: ReactNode) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path={path} element={<ProtectedRoute>{page}</ProtectedRoute>} />
          <Route path="/auth/login" element={<p>Login page</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  )
}

describe("Frontend pages", () => {
  beforeEach(() => {
    mocks.useAllDailyTasks.mockReturnValue({ data: [], isLoading: false, error: null })
    mocks.useAllTasksWithStatusNew.mockReturnValue({ data: [] })
    mocks.useAllTasksWithStatusInProgress.mockReturnValue({ data: [] })
    mocks.useAllTasksWithStatusCompleted.mockReturnValue({ data: [] })
    mocks.useCountDailysWithStatusNew.mockReturnValue({ data: 2 })
    mocks.useCountDailysWithStatusInProgress.mockReturnValue({ data: 1 })
    mocks.useCountDailysWithStatusCompleted.mockReturnValue({ data: 3 })
    mocks.useCountSubTasksWithStatusNew.mockReturnValue({ data: 4 })
    mocks.useCountSubTasksWithStatusInProgress.mockReturnValue({ data: 2 })
    mocks.useCountSubTasksWithStatusCompleted.mockReturnValue({ data: 5 })
    mocks.useGetWorkSessions.mockReturnValue({ data: [] })
    mocks.useGetWorkSettings.mockReturnValue({ data: null })
    mocks.usePublicHolidays.mockReturnValue({ data: [], isLoading: false })
    mocks.useAddWorkSession.mockReturnValue({ mutate: vi.fn(), isPending: false, error: null, reset: vi.fn() })
    mocks.useUpdateWorkSession.mockReturnValue({ mutate: vi.fn(), isPending: false, error: null, reset: vi.fn() })
    mocks.useDeleteWorkSession.mockReturnValue({ mutate: vi.fn(), isPending: false, error: null })
    mocks.useSaveWorkSettings.mockReturnValue({ mutate: vi.fn(), isPending: false })
    mocks.useAuth.mockReturnValue({
      user: {
        displayName: "Test User",
        email: "test@example.com",
        emailVerified: true,
        metadata: { creationTime: "2025-01-01", lastSignInTime: "2025-01-02" },
      },
      updateUserEmail: vi.fn(),
      updateUserPassword: vi.fn(),
      logout: vi.fn(),
    })
  })

  it("shows all landing page features, including Work Days", () => {
    renderPage(<LandingPage />)

    expect(screen.getByText("Welcome to Time Manager")).toBeInTheDocument()
    expect(screen.getByText("Work Days")).toBeInTheDocument()
    expect(screen.getByText("Key Features")).toBeInTheDocument()
    expect(screen.getByText("Getting Started")).toBeInTheDocument()
  })

  it("renders the calendar and its selected-date summary", () => {
    renderPage(<CalendarPage />)

    expect(screen.getByText("Calendar per week")).toBeInTheDocument()
    expect(screen.getByText(/Week \d+ of \d{4}/)).toBeInTheDocument()
    expect(screen.getAllByTestId("calendar").length).toBeGreaterThan(0)
  })

  it("renders the time-zone converter and default comparison zones", () => {
    renderPage(<TimeConverter />)

    expect(screen.getByText("Time Zone Converter")).toBeInTheDocument()
    expect(screen.getByText("Europe/London")).toBeInTheDocument()
    expect(screen.getByText("Asia/Tokyo")).toBeInTheDocument()
    expect(screen.getByText("Search time zone...")).toBeInTheDocument()
  })

  it("renders daily-task calendar and table views", () => {
    renderPage(<DailyTasks />)

    expect(screen.getByText("Daily Tasks")).toBeInTheDocument()
    expect(screen.getByRole("tab", { name: "Calendar View" })).toBeInTheDocument()
    expect(screen.getByRole("tab", { name: "Table View" })).toBeInTheDocument()
  })

  it("renders the three Kanban status columns", () => {
    renderPage(<KanbanBoard />)

    expect(screen.getByText("Status: new")).toBeInTheDocument()
    expect(screen.getByText("Status: in progress")).toBeInTheDocument()
    expect(screen.getByText("Status: completed")).toBeInTheDocument()
  })

  it("renders dashboard charts and status statistics", () => {
    renderPage(<DashBoard />)

    expect(screen.getByText("Dailys Status Distribution")).toBeInTheDocument()
    expect(screen.getByText("Sub Tasks Status Distribution")).toBeInTheDocument()
    expect(screen.getByText("Dailys with status New: 2")).toBeInTheDocument()
    expect(screen.getByText("SubTasks with status Completed: 5")).toBeInTheDocument()
  })

  it("renders work-session entry, quarter summaries, and annual settings", () => {
    renderPage(<WorkHoursPage />)

    expect(screen.getByText("Add work session")).toBeInTheDocument()
    expect(screen.getByText(/Sessions recorded in/)).toBeInTheDocument()
    expect(screen.getByText(/summary/)).toBeInTheDocument()
    expect(screen.getByLabelText(/Working days in/)).toBeInTheDocument()
  })

  it("renders profile details and account security actions", () => {
    renderPage(<UserDashboard />)

    expect(screen.getByText("Account Information")).toBeInTheDocument()
    expect(screen.getByText("Security")).toBeInTheDocument()
    expect(screen.getByDisplayValue("Test User")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Logout" })).toBeInTheDocument()
  })

  it.each([
    ["/dashboard", <DashBoard />, "Dailys Status Distribution"],
    ["/daily-tasks", <DailyTasks />, "Daily Tasks"],
    ["/kanban", <KanbanBoard />, "Status: new"],
    ["/work-days", <WorkHoursPage />, "Add work session"],
    ["/profile", <UserDashboard />, "Account Information"],
  ] as const)("renders protected page %s for an authenticated user", (path, page, content) => {
    renderProtectedPage(path, page)

    expect(screen.getByText(content)).toBeInTheDocument()
    expect(screen.queryByText("Login page")).not.toBeInTheDocument()
  })
})
