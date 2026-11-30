import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { MemoryRouter } from "react-router"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const mocks = vi.hoisted(() => ({
  useAuth: vi.fn(),
  useSidebar: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  useRouteError: vi.fn(),
  isRouteErrorResponse: vi.fn(),
}))

vi.mock("@/contexts/AuthContext", () => ({ useAuth: mocks.useAuth }))
vi.mock("@/components/ui/sidebar", () => ({
  SidebarMenu: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  SidebarMenuItem: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  useSidebar: mocks.useSidebar,
}))
vi.mock("sonner", () => ({
  toast: { success: mocks.toastSuccess, error: mocks.toastError },
}))
vi.mock("react-router", async (importOriginal) => {
  const original = await importOriginal<typeof import("react-router")>()
  return {
    ...original,
    useRouteError: mocks.useRouteError,
    isRouteErrorResponse: mocks.isRouteErrorResponse,
  }
})

import { NavUser } from "@/components/nav-user"
import { ModeToggle } from "@/components/mode-toggle"
import { ThemeProvider, useTheme } from "@/components/theme-provider"
import { ColumnWidthProvider, useColumnWidths } from "@/contexts/ColumnWidthContext"
import { ErrorBoundary } from "@/components/error-boundary"

function ThemeControls() {
  const { theme, setTheme, toggleTheme } = useTheme()
  return (
    <div>
      <output>{theme}</output>
      <button onClick={() => setTheme("light")}>Set light</button>
      <button onClick={toggleTheme}>Toggle</button>
    </div>
  )
}

function ColumnControls() {
  const { widths, setWidths } = useColumnWidths()
  return (
    <div>
      <output>{JSON.stringify(widths)}</output>
      <button onClick={() => setWidths({ name: 240 })}>Set widths</button>
      <button onClick={() => setWidths(previous => ({ ...previous, date: 160 }))}>Add width</button>
    </div>
  )
}

describe("ThemeProvider and ModeToggle", () => {
  beforeEach(() => {
    localStorage.clear()
    document.documentElement.className = ""
    document.getElementById("primereact-theme")?.remove()
    vi.stubGlobal("matchMedia", vi.fn().mockReturnValue({ matches: true }))
  })

  afterEach(() => document.getElementById("primereact-theme")?.remove())

  it("applies explicit themes and persists both set and toggle actions", async () => {
    render(
      <ThemeProvider defaultTheme="dark">
        <ThemeControls />
      </ThemeProvider>
    )
    expect(document.documentElement).toHaveClass("dark")

    fireEvent.click(screen.getByRole("button", { name: "Set light" }))
    await waitFor(() => expect(document.documentElement).toHaveClass("light"))
    expect(localStorage.getItem("vite-ui-theme")).toBe("light")

    fireEvent.click(screen.getByRole("button", { name: "Toggle" }))
    await waitFor(() => expect(document.documentElement).toHaveClass("dark"))
    expect(localStorage.getItem("vite-ui-theme")).toBe("dark")
    expect(document.getElementById("primereact-theme")).toHaveAttribute(
      "href",
      expect.stringContaining("lara-dark-indigo")
    )
  })

  it("resolves the system theme and updates an existing stylesheet", async () => {
    const link = document.createElement("link")
    link.id = "primereact-theme"
    link.rel = "stylesheet"
    document.head.appendChild(link)

    render(
      <ThemeProvider defaultTheme="system">
        <ThemeControls />
      </ThemeProvider>
    )
    expect(document.documentElement).toHaveClass("dark")
    expect(link.href).toContain("lara-dark-indigo")
  })

  it("offers light, dark and system theme options", async () => {
    const user = userEvent.setup()
    render(<ThemeProvider><ModeToggle /></ThemeProvider>)
    await user.click(screen.getByRole("button", { name: "Toggle theme" }))
    await user.click(await screen.findByRole("menuitem", { name: "Light" }))
    expect(localStorage.getItem("vite-ui-theme")).toBe("light")

    await user.click(screen.getByRole("button", { name: "Toggle theme" }))
    await user.click(await screen.findByRole("menuitem", { name: "System" }))
    expect(localStorage.getItem("vite-ui-theme")).toBe("system")
  })
})

describe("ColumnWidthProvider", () => {
  beforeEach(() => localStorage.clear())

  it("loads legacy per-parent widths and stores width updates", async () => {
    localStorage.setItem("sub-table-column-widths", JSON.stringify({
      "parent-1": { name: 200, date: 120 },
    }))
    render(
      <ColumnWidthProvider>
        <ColumnControls />
      </ColumnWidthProvider>
    )
    expect(screen.getByText('{"name":200,"date":120}')).toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: "Set widths" }))
    await waitFor(() => expect(localStorage.getItem("sub-table-column-widths"))
      .toBe('{"name":240}'))
    fireEvent.click(screen.getByRole("button", { name: "Add width" }))
    await waitFor(() => expect(localStorage.getItem("sub-table-column-widths"))
      .toBe('{"name":240,"date":160}'))
  })

  it("returns empty widths for malformed stored state", () => {
    localStorage.setItem("sub-table-column-widths", "{invalid")
    render(
      <ColumnWidthProvider>
        <ColumnControls />
      </ColumnWidthProvider>
    )
    expect(screen.getByText("{}")).toBeInTheDocument()
  })
})

describe("NavUser", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.useSidebar.mockReturnValue({ isMobile: false })
    mocks.useAuth.mockReturnValue({ user: null, logout: vi.fn().mockResolvedValue(undefined) })
  })

  it("shows guest login and user profile navigation", async () => {
    const user = userEvent.setup()
    const { rerender } = render(
      <MemoryRouter>
        <NavUser />
      </MemoryRouter>
    )
    await user.click(screen.getByRole("button"))
    expect(await screen.findByRole("menu")).toBeInTheDocument()
    await user.click(screen.getByRole("menuitem", { name: /Login/ }))
    expect(mocks.toastSuccess).not.toHaveBeenCalled()

    const logout = vi.fn().mockResolvedValue(undefined)
    mocks.useAuth.mockReturnValue({
      user: { displayName: "Taylor", email: "taylor@example.com", photoURL: "" },
      logout,
    })
    rerender(
      <MemoryRouter>
        <NavUser />
      </MemoryRouter>
    )
    expect(screen.getByText("Taylor")).toBeInTheDocument()
    await user.click(screen.getByRole("button"))
    await user.click(await screen.findByRole("button", { name: /Logout/ }))
    await waitFor(() => expect(logout).toHaveBeenCalled())
    expect(mocks.toastSuccess).toHaveBeenCalledWith("Logout successful")
  })

  it("reports logout failures", async () => {
    const user = userEvent.setup()
    mocks.useAuth.mockReturnValue({
      user: { displayName: "Taylor", email: "taylor@example.com" },
      logout: vi.fn().mockRejectedValue(new Error("offline")),
    })
    render(<MemoryRouter><NavUser /></MemoryRouter>)
    await user.click(screen.getByRole("button"))
    await user.click(await screen.findByRole("button", { name: /Logout/ }))
    await waitFor(() => expect(mocks.toastError).toHaveBeenCalledWith("Logout failed"))
  })

  it("derives initials from an email when the account name is blank", () => {
    mocks.useSidebar.mockReturnValue({ isMobile: true })
    mocks.useAuth.mockReturnValue({
      user: { displayName: " ", email: "taylor.gelu@example.com" },
      logout: vi.fn(),
    })
    render(<MemoryRouter><NavUser /></MemoryRouter>)
    expect(screen.getByText("T G")).toBeInTheDocument()
  })
})

describe("ErrorBoundary", () => {
  beforeEach(() => vi.clearAllMocks())

  it("renders a not-found page for 404 route errors", () => {
    mocks.useRouteError.mockReturnValue({ status: 404 })
    mocks.isRouteErrorResponse.mockReturnValue(true)
    render(<MemoryRouter><ErrorBoundary /></MemoryRouter>)
    expect(screen.getByText("404 - Pagină negăsită")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Înapoi acasă" })).toHaveAttribute("href", "/")
  })

  it("renders status and generic error states", () => {
    mocks.useRouteError.mockReturnValue({ status: 500, statusText: "Internal error" })
    mocks.isRouteErrorResponse.mockReturnValue(true)
    const { rerender } = render(<MemoryRouter><ErrorBoundary /></MemoryRouter>)
    expect(screen.getByText("Internal error")).toBeInTheDocument()

    mocks.useRouteError.mockReturnValue(new Error("Unexpected"))
    mocks.isRouteErrorResponse.mockReturnValue(false)
    rerender(<MemoryRouter><ErrorBoundary /></MemoryRouter>)
    expect(screen.getByText("Oops!")).toBeInTheDocument()
  })
})
