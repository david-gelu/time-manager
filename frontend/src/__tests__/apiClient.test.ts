import { beforeEach, describe, expect, it, vi } from "vitest"

const authMock = vi.hoisted(() => ({
  currentUser: null as null | { getIdToken: () => Promise<string> },
}))

vi.mock("@/lib/firebase", () => ({ auth: authMock }))

import apiFetch from "@/lib/apiClient"

function response(status: number, body: string) {
  return { ok: status >= 200 && status < 300, status, text: vi.fn().mockResolvedValue(body) }
}

describe("apiFetch", () => {
  const fetchMock = vi.fn()

  beforeEach(() => {
    authMock.currentUser = null
    fetchMock.mockReset()
    vi.stubGlobal("fetch", fetchMock)
  })

  it("sends authenticated requests and parses JSON responses", async () => {
    authMock.currentUser = { getIdToken: vi.fn().mockResolvedValue("id-token") }
    fetchMock.mockResolvedValue(response(200, '{"ok":true}'))

    await expect(apiFetch("/tasks", { method: "POST", headers: { "X-Test": "yes" }, body: "{}" }))
      .resolves.toEqual({ ok: true })

    expect(fetchMock).toHaveBeenCalledWith(expect.stringMatching(/\/api\/tasks$/), expect.objectContaining({
      method: "POST",
      credentials: "include",
      body: "{}",
      headers: {
        "Content-Type": "application/json",
        Authorization: expect.stringMatching(/^Bearer /),
        "X-Test": "yes",
      },
    }))
  })

  it("continues without authorization if token retrieval fails", async () => {
    authMock.currentUser = { getIdToken: vi.fn().mockRejectedValue(new Error("expired")) }
    fetchMock.mockResolvedValue(response(204, ""))

    await expect(apiFetch("/tasks")).resolves.toBeNull()
    expect(fetchMock).toHaveBeenCalledWith(expect.stringMatching(/\/api\/tasks$/), expect.objectContaining({
      headers: expect.objectContaining({ Authorization: "" }),
    }))
  })

  it.each([
    [400, '{"error":"Bad request"}', "Bad request"],
    [401, '{"message":"Unauthorized"}', "Unauthorized"],
    [500, "not json", "API error 500"],
  ])("turns HTTP %i failures into errors", async (status, body, message) => {
    fetchMock.mockResolvedValue(response(status, body))
    await expect(apiFetch("/tasks")).rejects.toThrow(message)
  })

  it("uses an empty object when optional request headers are omitted", async () => {
    fetchMock.mockResolvedValue(response(200, "null"))
    await expect(apiFetch("/tasks")).resolves.toBeNull()
  })
})
