import { beforeEach, describe, expect, it, vi } from "vitest"

const {
  mockFind,
  mockFindOne,
  mockFindOneAndUpdate,
  mockCreate,
  mockDeleteOne,
} = vi.hoisted(() => ({
  mockFind: vi.fn(),
  mockFindOne: vi.fn(),
  mockFindOneAndUpdate: vi.fn(),
  mockCreate: vi.fn(),
  mockDeleteOne: vi.fn(),
}))

vi.mock("../models/workLog", () => ({
  WorkSessionModel: {
    find: mockFind,
    findOne: mockFindOne,
    findOneAndUpdate: mockFindOneAndUpdate,
    create: mockCreate,
    deleteOne: mockDeleteOne,
  },
  WorkSettingsModel: {
    findOne: mockFindOne,
    findOneAndUpdate: mockFindOneAndUpdate,
  },
}))

vi.mock("../middleware/authMiddleware", () => ({
  authMiddleware: (req: any, _res: unknown, next: () => void) => {
    if (req.headers?.authorization === "Bearer test-token") {
      req.user = user
    }
    next()
  },
}))

import request from "supertest"
import app from "../serverless"
import workSessionsRouter from "../routes/workSessions"

const user = { uid: "test-user-123" }
const validId = "507f1f77bcf86cd799439011"
const session = {
  _id: validId,
  userId: user.uid,
  startDate: "2026-03-02T09:00:00",
  endDate: "2026-03-02T17:00:00",
}

function mockResponse() {
  const res: any = {}
  res.status = vi.fn().mockReturnValue(res)
  res.json = vi.fn().mockReturnValue(res)
  return res
}

async function callRoute(method: string, path: string, req: any) {
  const layer = workSessionsRouter.stack.find((item: any) =>
    item.route?.path === path && item.route.methods[method]
  )
  if (!layer?.route) throw new Error(`Route ${method.toUpperCase()} ${path} not found`)

  const res = mockResponse()
  for (const handler of layer.route.stack) {
    await handler.handle(req, res, () => undefined)
  }
  return res
}

describe("Work session API routes", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("returns server errors when session and settings operations fail", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {})
    const start = "2026-03-02T09:00"
    const end = "2026-03-02T17:00"

    mockFind.mockReturnValue({ sort: vi.fn().mockRejectedValue(new Error("find failed")) })
    expect((await callRoute("get", "/work-sessions", { user, query: {} })).status)
      .toHaveBeenCalledWith(500)

    mockFindOne.mockRejectedValueOnce(new Error("overlap lookup failed"))
    expect((await callRoute("post", "/add-work-session", {
      user, body: { startDate: start, endDate: end },
    })).status).toHaveBeenCalledWith(500)

    mockFindOne.mockRejectedValueOnce(new Error("overlap lookup failed"))
    expect((await callRoute("post", "/update-work-session", {
      user, body: { sessionId: validId, startDate: start, endDate: end },
    })).status).toHaveBeenCalledWith(500)

    mockDeleteOne.mockRejectedValueOnce(new Error("delete failed"))
    expect((await callRoute("delete", "/delete-work-session/:sessionId", {
      user, params: { sessionId: validId },
    })).status).toHaveBeenCalledWith(500)

    mockFindOne.mockRejectedValueOnce(new Error("settings lookup failed"))
    expect((await callRoute("get", "/work-settings", { user, query: {} })).status)
      .toHaveBeenCalledWith(500)

    mockFindOneAndUpdate.mockRejectedValueOnce(new Error("settings save failed"))
    expect((await callRoute("post", "/save-work-settings", {
      user, body: { year: 2026, workingDaysOverride: null },
    })).status).toHaveBeenCalledWith(500)

    errorSpy.mockRestore()
  })

  it("rejects unauthorized writes and invalid settings overrides", async () => {
    const unauthorizedRoutes = [
      ["post", "/add-work-session", { body: {} }],
      ["post", "/update-work-session", { body: {} }],
      ["delete", "/delete-work-session/:sessionId", { params: { sessionId: validId } }],
      ["get", "/work-settings", { query: {} }],
      ["post", "/save-work-settings", { body: {} }],
    ] as const

    for (const [method, path, values] of unauthorizedRoutes) {
      const res = await callRoute(method, path, { user: null, ...values })
      expect(res.status).toHaveBeenCalledWith(401)
    }

    for (const workingDaysOverride of [-1, 367, 1.5]) {
      const res = await callRoute("post", "/save-work-settings", {
        user,
        body: { year: 2026, workingDaysOverride },
      })
      expect(res.status).toHaveBeenCalledWith(400)
    }
  })

  describe("GET /work-sessions", () => {
    it("lists the authenticated user's sessions in start-date order", async () => {
      const sort = vi.fn().mockResolvedValue([session])
      mockFind.mockReturnValue({ sort })

      const res = await callRoute("get", "/work-sessions", {
        user,
        query: { year: "2026" },
      })

      expect(mockFind).toHaveBeenCalledWith({
        userId: user.uid,
        startDate: { $gte: "2026-01-01T00:00:00", $lt: "2027-01-01T00:00:00" },
      })
      expect(sort).toHaveBeenCalledWith({ startDate: 1 })
      expect(res.status).toHaveBeenCalledWith(200)
      expect(res.json).toHaveBeenCalledWith([session])
    })

    it("returns 401 when no authenticated user is attached", async () => {
      const res = await callRoute("get", "/work-sessions", { user: null, query: {} })
      expect(res.status).toHaveBeenCalledWith(401)
    })
  })

  describe("POST /add-work-session", () => {
    it("normalizes local timestamps and creates a non-overlapping session", async () => {
      mockFindOne.mockResolvedValue(null)
      mockCreate.mockResolvedValue(session)

      const res = await callRoute("post", "/add-work-session", {
        user,
        body: { startDate: "2026-03-02T09:00", endDate: "2026-03-02T17:00" },
      })

      expect(mockCreate).toHaveBeenCalledWith({
        userId: user.uid,
        startDate: session.startDate,
        endDate: session.endDate,
      })
      expect(res.status).toHaveBeenCalledWith(201)
      expect(res.json).toHaveBeenCalledWith(session)
    })

    it.each([
      [{ startDate: "", endDate: "2026-03-02T17:00" }, "startDate and endDate are required"],
      [{ startDate: "not-a-date", endDate: "2026-03-02T17:00" }, "Invalid date format"],
      [{ startDate: "2026-03-02T17:00", endDate: "2026-03-02T09:00" }, "End date must be after start date"],
    ])("rejects invalid session data", async (body, error) => {
      const res = await callRoute("post", "/add-work-session", { user, body })
      expect(res.status).toHaveBeenCalledWith(400)
      expect(res.json).toHaveBeenCalledWith({ error })
      expect(mockCreate).not.toHaveBeenCalled()
    })

    it("rejects a session that overlaps an existing session", async () => {
      mockFindOne.mockResolvedValue(session)

      const res = await callRoute("post", "/add-work-session", {
        user,
        body: { startDate: "2026-03-02T10:00", endDate: "2026-03-02T18:00" },
      })

      expect(res.status).toHaveBeenCalledWith(409)
      expect(mockCreate).not.toHaveBeenCalled()
    })
  })

  describe("POST /update-work-session", () => {
    const body = {
      sessionId: validId,
      startDate: "2026-03-02T10:00",
      endDate: "2026-03-02T18:00",
    }

    it("updates the matching user's session", async () => {
      mockFindOne.mockResolvedValue(null)
      mockFindOneAndUpdate.mockResolvedValue({ ...session, startDate: "2026-03-02T10:00:00" })

      const res = await callRoute("post", "/update-work-session", { user, body })

      expect(mockFindOneAndUpdate).toHaveBeenCalledWith(
        { _id: validId, userId: user.uid },
        { $set: { startDate: "2026-03-02T10:00:00", endDate: "2026-03-02T18:00:00" } },
        { new: true, runValidators: true }
      )
      expect(res.status).toHaveBeenCalledWith(200)
    })

    it("rejects missing or invalid session IDs", async () => {
      const res = await callRoute("post", "/update-work-session", {
        user,
        body: { ...body, sessionId: "invalid" },
      })

      expect(res.status).toHaveBeenCalledWith(400)
      expect(mockFindOneAndUpdate).not.toHaveBeenCalled()
    })

    it("rejects updates that overlap another session", async () => {
      mockFindOne.mockResolvedValue(session)

      const res = await callRoute("post", "/update-work-session", { user, body })

      expect(res.status).toHaveBeenCalledWith(409)
      expect(mockFindOneAndUpdate).not.toHaveBeenCalled()
    })

    it("returns 404 when the session does not belong to the user or does not exist", async () => {
      mockFindOne.mockResolvedValue(null)
      mockFindOneAndUpdate.mockResolvedValue(null)

      const res = await callRoute("post", "/update-work-session", { user, body })

      expect(res.status).toHaveBeenCalledWith(404)
    })
  })

  describe("DELETE /delete-work-session/:sessionId", () => {
    it("rejects malformed IDs", async () => {
      const res = await callRoute("delete", "/delete-work-session/:sessionId", {
        user,
        params: { sessionId: "invalid" },
      })
      expect(res.status).toHaveBeenCalledWith(400)
    })

    it("returns 404 when no session was deleted", async () => {
      mockDeleteOne.mockResolvedValue({ deletedCount: 0 })

      const res = await callRoute("delete", "/delete-work-session/:sessionId", {
        user,
        params: { sessionId: validId },
      })

      expect(res.status).toHaveBeenCalledWith(404)
    })

    it("deletes only the authenticated user's session", async () => {
      mockDeleteOne.mockResolvedValue({ deletedCount: 1 })

      const res = await callRoute("delete", "/delete-work-session/:sessionId", {
        user,
        params: { sessionId: validId },
      })

      expect(mockDeleteOne).toHaveBeenCalledWith({ _id: validId, userId: user.uid })
      expect(res.status).toHaveBeenCalledWith(200)
      expect(res.json).toHaveBeenCalledWith({ _id: validId })
    })
  })

  describe("Work settings", () => {
    it("returns the settings for the requested year", async () => {
      const settings = { year: 2026, workingDaysOverride: 220 }
      mockFindOne.mockResolvedValue(settings)

      const res = await callRoute("get", "/work-settings", { user, query: { year: "2026" } })

      expect(mockFindOne).toHaveBeenCalledWith({ userId: user.uid, year: 2026 })
      expect(res.status).toHaveBeenCalledWith(200)
      expect(res.json).toHaveBeenCalledWith(settings)
    })

    it("saves a valid annual override", async () => {
      const settings = { year: 2026, workingDaysOverride: 220 }
      mockFindOneAndUpdate.mockResolvedValue(settings)

      const res = await callRoute("post", "/save-work-settings", {
        user,
        body: settings,
      })

      expect(mockFindOneAndUpdate).toHaveBeenCalledWith(
        { userId: user.uid, year: 2026 },
        { $set: { workingDaysOverride: 220 } },
        { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
      )
      expect(res.status).toHaveBeenCalledWith(200)
    })

    it.each([-1, 367, 1.5])("rejects invalid settings values: %s", async (workingDaysOverride) => {
      const res = await callRoute("post", "/save-work-settings", {
        user,
        body: { year: 2026, workingDaysOverride },
      })

      expect(res.status).toHaveBeenCalledWith(400)
      expect(mockFindOneAndUpdate).not.toHaveBeenCalled()
    })

    it("allows a null override to select automatic calculation", async () => {
      mockFindOneAndUpdate.mockResolvedValue({ year: 2026, workingDaysOverride: null })

      const res = await callRoute("post", "/save-work-settings", {
        user,
        body: { year: 2026, workingDaysOverride: null },
      })

      expect(res.status).toHaveBeenCalledWith(200)
    })

    it("rejects a missing year", async () => {
      const res = await callRoute("post", "/save-work-settings", {
        user,
        body: { workingDaysOverride: null },
      })
      expect(res.status).toHaveBeenCalledWith(400)
    })
  })

  it("mounts work-session endpoints under the API prefix", async () => {
    mockFindOne.mockResolvedValue(null)

    const res = await request(app)
      .get("/api/work-settings?year=2026")
      .set("Authorization", "Bearer test-token")

    expect(res.status).toBe(200)
    expect(res.body).toBeNull()
  })
})
