import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen } from "@testing-library/react"
import type { ReactNode } from "react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { Status } from "@/types"

const mocks = vi.hoisted(() => ({
  useGetSubTask: vi.fn(),
}))

vi.mock("@/lib/queries", () => ({
  useGetSubTask: mocks.useGetSubTask,
}))

vi.mock("@/components/ui/drawer", () => ({
  Drawer: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  DrawerTrigger: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  DrawerContent: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  DrawerDescription: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  DrawerFooter: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  DrawerHeader: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  DrawerTitle: ({ children }: { children: ReactNode }) => <h2>{children}</h2>,
  DrawerClose: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}))

import { SubTaskDetails } from "@/components/sub-task-details"

function renderDetails(trigger?: ReactNode) {
  const queryClient = new QueryClient()
  return render(
    <QueryClientProvider client={queryClient}>
      <SubTaskDetails taskId="task-1" trigger={trigger} />
    </QueryClientProvider>
  )
}

describe("SubTaskDetails", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(console, "log").mockImplementation(() => {})
  })

  it("shows loading content and the default trigger when no task is loaded", () => {
    mocks.useGetSubTask.mockReturnValue({ data: undefined })

    renderDetails()

    expect(screen.getByRole("button", { name: "View" })).toBeInTheDocument()
    expect(screen.getByText("Se încarcă datele...")).toBeInTheDocument()
  })

  it.each([
    [Status.NEW, "destructive"],
    [Status.IN_PROGRESS, "default"],
    [Status.COMPLETED, "secondary"],
  ] as const)("renders task details and checklist for %s", (status, _variant) => {
    mocks.useGetSubTask.mockReturnValue({
      data: {
        task_name: "Prepare report",
        description: "Collect the results",
        status,
        start_date: "2026-03-01T09:00:00.000Z",
        end_date: "2026-03-01T10:00:00.000Z",
        checklist: [{ label: "Review data", checked: true }],
      },
    })

    renderDetails(<button type="button">Open details</button>)

    expect(screen.getByRole("button", { name: "Open details" })).toBeInTheDocument()
    expect(screen.getByText("Prepare report")).toBeInTheDocument()
    expect(screen.getByText("Description: Collect the results")).toBeInTheDocument()
    expect(screen.getByText(status)).toBeInTheDocument()
    expect(screen.getByText("Review data")).toBeInTheDocument()
    expect(screen.getByText(/Start:/)).toHaveTextContent("01-03-2026")
    expect(screen.getByText(/End:/)).toHaveTextContent("01-03-2026")
    expect(screen.getByRole("button", { name: "Închide" })).toBeInTheDocument()
  })
})
