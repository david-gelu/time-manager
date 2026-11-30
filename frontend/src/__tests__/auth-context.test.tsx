import { act, renderHook, waitFor } from "@testing-library/react"
import type { ReactNode } from "react"
import { beforeEach, describe, expect, it, vi } from "vitest"

const mocks = vi.hoisted(() => ({
  auth: { currentUser: null as null | { getIdToken: () => Promise<string> } },
  onAuthStateChanged: vi.fn(),
  createUserWithEmailAndPassword: vi.fn(),
  signInWithEmailAndPassword: vi.fn(),
  signInWithPopup: vi.fn(),
  signOut: vi.fn(),
  updateEmail: vi.fn(),
  updatePassword: vi.fn(),
  setCustomParameters: vi.fn(),
}))

vi.mock("@/lib/firebase", () => ({ auth: mocks.auth }))
vi.mock("firebase/auth", () => ({
  GoogleAuthProvider: class {
    setCustomParameters = mocks.setCustomParameters
  },
  signInWithPopup: mocks.signInWithPopup,
  onAuthStateChanged: mocks.onAuthStateChanged,
  createUserWithEmailAndPassword: mocks.createUserWithEmailAndPassword,
  signInWithEmailAndPassword: mocks.signInWithEmailAndPassword,
  signOut: mocks.signOut,
  updateEmail: mocks.updateEmail,
  updatePassword: mocks.updatePassword,
}))

import { AuthProvider, useAuth } from "@/contexts/AuthContext"

function wrapper({ children }: { children: ReactNode }) {
  return <AuthProvider>{children}</AuthProvider>
}

describe("AuthContext", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.auth.currentUser = null
    mocks.onAuthStateChanged.mockImplementation((_auth, callback) => {
      callback(null)
      return vi.fn()
    })
  })

  it("tracks auth state and unsubscribes during cleanup", async () => {
    const user = { uid: "u1", email: "u@example.com" }
    const unsubscribe = vi.fn()
    mocks.onAuthStateChanged.mockImplementation((_auth, callback) => {
      callback(user)
      return unsubscribe
    })
    const { result, unmount } = renderHook(() => useAuth(), { wrapper })

    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.user).toEqual(user)
    unmount()
    expect(unsubscribe).toHaveBeenCalled()
  })

  it("maps registration and sign-in errors and returns successful results", async () => {
    const { result } = renderHook(() => useAuth(), { wrapper })
    const success = { user: { uid: "u1" } }
    mocks.createUserWithEmailAndPassword.mockResolvedValue(success)
    mocks.signInWithEmailAndPassword.mockResolvedValue(success)

    await expect(result.current.signUp("u@example.com", "secret")).resolves.toBe(success)
    await expect(result.current.signIn("u@example.com", "secret")).resolves.toBe(success)

    const errors = [
      ["auth/email-already-in-use", "Acest email este deja folosit"],
      ["auth/invalid-email", "Email invalid"],
      ["auth/weak-password", "Parola este prea slabă"],
      ["auth/other", "Nu s-a putut crea contul"],
    ]
    for (const [code, message] of errors) {
      mocks.createUserWithEmailAndPassword.mockRejectedValueOnce({ code, message: "provider error" })
      await expect(result.current.signUp("u@example.com", "secret")).rejects.toThrow(message)
    }

    for (const [code, message] of [
      ["auth/user-not-found", "Email sau parolă incorectă"],
      ["auth/wrong-password", "Email sau parolă incorectă"],
      ["auth/invalid-email", "Email invalid"],
      ["auth/user-disabled", "Acest cont a fost dezactivat"],
      ["auth/invalid-credential", "Email sau parolă incorectă"],
      ["auth/other", "Autentificare eșuată"],
    ]) {
      mocks.signInWithEmailAndPassword.mockRejectedValueOnce({ code, message: "provider error" })
      await expect(result.current.signIn("u@example.com", "secret")).rejects.toThrow(message)
    }
  })

  it("handles Google sign-in success, popup errors, and cancellation", async () => {
    const { result } = renderHook(() => useAuth(), { wrapper })
    const user = { uid: "u1" }
    mocks.signInWithPopup.mockResolvedValueOnce({ user })
    await act(async () => result.current.signInWithGoogle())
    expect(mocks.setCustomParameters).toHaveBeenCalledWith({ prompt: "select_account" })
    expect(result.current.user).toEqual(user)

    const errors = [
      ["auth/popup-closed-by-user", "Fereastră închisă. Te rugăm să încerci din nou."],
      ["auth/popup-blocked", "Pop-up blocat de browser. Te rugăm să permiți pop-up-urile."],
      ["auth/other", "Autentificarea cu Google a eșuat"],
    ]
    for (const [code, message] of errors) {
      mocks.signInWithPopup.mockRejectedValueOnce({ code, message: "provider error" })
      await expect(result.current.signInWithGoogle()).rejects.toThrow(message)
    }
    mocks.signInWithPopup.mockRejectedValueOnce({ code: "auth/cancelled-popup-request" })
    await expect(result.current.signInWithGoogle()).resolves.toBeUndefined()
  })

  it("updates credentials, returns tokens, and reports missing current users", async () => {
    const currentUser = { getIdToken: vi.fn().mockResolvedValue("id-token") }
    mocks.auth.currentUser = currentUser
    const { result } = renderHook(() => useAuth(), { wrapper })

    await result.current.updateUserEmail("new@example.com")
    await result.current.updateUserPassword("new-password")
    await expect(result.current.getIdToken()).resolves.toBe("id-token")
    expect(mocks.updateEmail).toHaveBeenCalledWith(currentUser, "new@example.com")
    expect(mocks.updatePassword).toHaveBeenCalledWith(currentUser, "new-password")
    await result.current.logout()
    expect(mocks.signOut).toHaveBeenCalledWith(mocks.auth)

    mocks.auth.currentUser = null
    await expect(result.current.updateUserEmail("x@example.com")).rejects.toThrow("Nu ești autentificat")
    await expect(result.current.updateUserPassword("new-password")).rejects.toThrow("Nu ești autentificat")
    await expect(result.current.getIdToken()).resolves.toBeNull()
  })

  it("rethrows logout failures", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {})
    mocks.signOut.mockRejectedValue(new Error("offline"))
    const { result } = renderHook(() => useAuth(), { wrapper })

    await expect(result.current.logout()).rejects.toThrow("offline")
    expect(error).toHaveBeenCalledWith("Logout error:", expect.any(Error))
    error.mockRestore()
  })
})
