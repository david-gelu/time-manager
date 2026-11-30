import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { MemoryRouter, Route, Routes, useLocation } from "react-router"
import { beforeEach, describe, expect, it, vi } from "vitest"

const mocks = vi.hoisted(() => ({
  useAuth: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  sendEmailVerification: vi.fn(),
  updateProfile: vi.fn(),
}))

vi.mock("@/contexts/AuthContext", () => ({ useAuth: mocks.useAuth }))
vi.mock("sonner", () => ({
  toast: { success: mocks.toastSuccess, error: mocks.toastError },
}))
vi.mock("firebase/auth", () => ({
  sendEmailVerification: mocks.sendEmailVerification,
  updateProfile: mocks.updateProfile,
}))

import { Login } from "@/components/auth/Login"
import { Register } from "@/components/auth/Register"
import { ProtectedRoute } from "@/components/auth/ProtectedRoute"
import { UserDashboard } from "@/components/auth/UserDashboard"

function renderLogin(path = "/auth/login", state?: { from: string }) {
  return render(
    <MemoryRouter initialEntries={[{ pathname: path, state }]}>
      <Routes>
        <Route path="/auth/login" element={<Login />} />
        <Route path="/" element={<div>Home route</div>} />
        <Route path="/dashboard" element={<div>Dashboard route</div>} />
      </Routes>
    </MemoryRouter>
  )
}

function renderRegister() {
  return render(
    <MemoryRouter initialEntries={["/auth/register"]}>
      <Routes>
        <Route path="/auth/register" element={<Register />} />
        <Route path="/" element={<div>Home route</div>} />
        <Route path="/auth/login" element={<div>Login route</div>} />
      </Routes>
    </MemoryRouter>
  )
}

describe("Login component", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.useAuth.mockReturnValue({
      user: null,
      signIn: vi.fn().mockResolvedValue({}),
      signInWithGoogle: vi.fn().mockResolvedValue(undefined),
    })
  })

  it("returns to the originally requested protected route after sign-in", async () => {
    renderLogin("/auth/login", { from: "/dashboard" })
    fireEvent.change(screen.getByPlaceholderText("Email"), { target: { value: "user@example.com" } })
    fireEvent.change(screen.getByPlaceholderText("Parolă"), { target: { value: "password" } })
    fireEvent.click(screen.getByRole("button", { name: "Connect" }))

    await waitFor(() => expect(mocks.toastSuccess).toHaveBeenCalledWith("Autentificare reușită!"))
    expect(await screen.findByText("Dashboard route")).toBeInTheDocument()
  })

  it("reports password and Google sign-in failures", async () => {
    mocks.useAuth.mockReturnValue({
      user: null,
      signIn: vi.fn().mockRejectedValue(new Error("Bad credentials")),
      signInWithGoogle: vi.fn().mockRejectedValue(new Error("Google unavailable")),
    })
    renderLogin()

    fireEvent.change(screen.getByPlaceholderText("Email"), { target: { value: "user@example.com" } })
    fireEvent.change(screen.getByPlaceholderText("Parolă"), { target: { value: "bad" } })
    fireEvent.click(screen.getByRole("button", { name: "Connect" }))
    await waitFor(() => expect(mocks.toastError).toHaveBeenCalledWith("Bad credentials"))

    fireEvent.click(screen.getByRole("button", { name: "Connect with Google" }))
    await waitFor(() => expect(mocks.toastError).toHaveBeenCalledWith("Google unavailable"))
  })

  it("redirects an already signed-in user and displays no form", () => {
    mocks.useAuth.mockReturnValue({ user: { uid: "u1" } })
    renderLogin()
    expect(screen.queryByText("Conectează-te")).not.toBeInTheDocument()
  })
})

describe("Register component", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.useAuth.mockReturnValue({
      signUp: vi.fn().mockResolvedValue({}),
      signInWithGoogle: vi.fn().mockResolvedValue(undefined),
    })
  })

  it("rejects mismatched and short passwords", () => {
    renderRegister()
    fireEvent.change(screen.getByPlaceholderText("Email"), { target: { value: "user@example.com" } })
    fireEvent.change(screen.getByPlaceholderText("Parolă"), { target: { value: "short" } })
    fireEvent.change(screen.getByPlaceholderText("Confirmă parola"), { target: { value: "different" } })
    fireEvent.click(screen.getByRole("button", { name: "Create account" }))
    expect(mocks.toastError).toHaveBeenCalledWith("Parolele nu coincid")

    fireEvent.change(screen.getByPlaceholderText("Confirmă parola"), { target: { value: "short" } })
    fireEvent.click(screen.getByRole("button", { name: "Create account" }))
    expect(mocks.toastError).toHaveBeenCalledWith("Parola trebuie să aibă cel puțin 6 caractere")
  })

  it("creates an account and handles creation and Google failures", async () => {
    const signUp = vi.fn().mockResolvedValue({})
    const google = vi.fn().mockRejectedValue(new Error("Google blocked"))
    mocks.useAuth.mockReturnValue({ signUp, signInWithGoogle: google })
    const firstRender = renderRegister()

    fireEvent.change(screen.getByPlaceholderText("Email"), { target: { value: "user@example.com" } })
    fireEvent.change(screen.getByPlaceholderText("Parolă"), { target: { value: "secret123" } })
    fireEvent.change(screen.getByPlaceholderText("Confirmă parola"), { target: { value: "secret123" } })
    fireEvent.click(screen.getByRole("button", { name: "Create account" }))

    await waitFor(() => expect(signUp).toHaveBeenCalledWith("user@example.com", "secret123"))
    expect(await screen.findByText("Home route")).toBeInTheDocument()
    firstRender.unmount()

    mocks.useAuth.mockReturnValue({
      signUp: vi.fn().mockRejectedValue(new Error("Signup failed")),
      signInWithGoogle: google,
    })
    renderRegister()
    fireEvent.change(screen.getByPlaceholderText("Email"), { target: { value: "user@example.com" } })
    fireEvent.change(screen.getByPlaceholderText("Parolă"), { target: { value: "secret123" } })
    fireEvent.change(screen.getByPlaceholderText("Confirmă parola"), { target: { value: "secret123" } })
    fireEvent.click(screen.getByRole("button", { name: "Create account" }))
    await waitFor(() => expect(mocks.toastError).toHaveBeenCalledWith("Signup failed"))

    fireEvent.click(screen.getByRole("button", { name: "Connect with Google" }))
    await waitFor(() => expect(mocks.toastError).toHaveBeenCalledWith("Google blocked"))
  })
})

describe("ProtectedRoute component", () => {
  beforeEach(() => vi.clearAllMocks())

  const protectedPaths = ["/dashboard", "/daily-tasks", "/kanban", "/work-days", "/profile"]

  function LoginRoute() {
    const location = useLocation()
    return <p>Login route: {(location.state as { from?: string } | null)?.from}</p>
  }

  const renderProtected = (path: string) => render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path={path} element={<ProtectedRoute><p>Protected content: {path}</p></ProtectedRoute>} />
        <Route path="/auth/login" element={<LoginRoute />} />
      </Routes>
    </MemoryRouter>
  )

  it("shows a loading state while authentication is unresolved", () => {
    mocks.useAuth.mockReturnValue({ user: null, loading: true })
    renderProtected("/dashboard")
    expect(document.querySelector(".animate-spin")).toBeInTheDocument()
  })

  it.each(protectedPaths)("redirects guests from %s and preserves the requested path", async (path) => {
    mocks.useAuth.mockReturnValue({ user: null, loading: false })
    renderProtected(path)

    expect(await screen.findByText(`Login route: ${path}`)).toBeInTheDocument()
    expect(screen.queryByText(`Protected content: ${path}`)).not.toBeInTheDocument()
  })

  it.each(protectedPaths)("renders %s for authenticated users", (path) => {
    mocks.useAuth.mockReturnValue({ user: { uid: "u1" }, loading: false })
    renderProtected(path)
    expect(screen.getByText(`Protected content: ${path}`)).toBeInTheDocument()
  })
})

describe("UserDashboard component", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.useAuth.mockReturnValue({
      user: {
        uid: "u1",
        displayName: "Test User",
        email: "user@example.com",
        emailVerified: false,
        metadata: { creationTime: "2026-01-01", lastSignInTime: "2026-01-02" },
      },
      updateUserEmail: vi.fn().mockResolvedValue(undefined),
      updateUserPassword: vi.fn().mockResolvedValue(undefined),
      logout: vi.fn().mockResolvedValue(undefined),
    })
  })

  it("renders account details and completes email, password, and verification actions", async () => {
    render(<UserDashboard />)
    expect(screen.getByText("Account Information")).toBeInTheDocument()
    expect(screen.getByText("user@example.com")).toBeInTheDocument()

    fireEvent.change(screen.getByPlaceholderText("email@example.com"), {
      target: { value: "new@example.com" },
    })
    fireEvent.click(screen.getByRole("button", { name: "Update email" }))
    await waitFor(() => expect(mocks.useAuth().updateUserEmail).toHaveBeenCalledWith("new@example.com"))

    fireEvent.change(screen.getByPlaceholderText("Minimum 6 characters"), {
      target: { value: "newpassword" },
    })
    fireEvent.click(screen.getByRole("button", { name: "Change password" }))
    await waitFor(() => expect(mocks.useAuth().updateUserPassword).toHaveBeenCalledWith("newpassword"))

    fireEvent.click(screen.getByRole("button", { name: "Verify email" }))
    await waitFor(() => expect(mocks.sendEmailVerification).toHaveBeenCalled())
  })
})
