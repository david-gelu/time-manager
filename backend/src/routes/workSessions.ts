// routes/workSessions.ts
import { isValidObjectId } from "mongoose"
import { WorkSessionModel, WorkSettingsModel } from "../models/workLog"
import { authMiddleware, AuthRequest } from "../middleware/authMiddleware"
import { Router } from "express"

const LOCAL_ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/
const normalize = (s: string) => (s.length === 16 ? `${s}:00` : s)

function validateSession(body: any): string | null {
  const { startDate, endDate } = body
  if (!startDate || !endDate) return "startDate and endDate are required"
  if (!LOCAL_ISO.test(startDate) || !LOCAL_ISO.test(endDate)) return "Invalid date format"
  if (normalize(endDate) < normalize(startDate)) return "End date must be after start date"
  return null
}

const router = Router()

// intervale suprapuse = ore numărate de două ori
async function findOverlap(userId: string, start: string, end: string, excludeId?: string) {
  return WorkSessionModel.findOne({
    userId,
    ...(excludeId && { _id: { $ne: excludeId } }),
    startDate: { $lt: end },
    endDate: { $gt: start },
  })
}

router.get("/work-sessions", authMiddleware, async (req: AuthRequest, res) => {
  try {
    if (!req.user) return res.status(401).json({ error: "Unauthorized" })

    const year = Number(req.query.year) || new Date().getFullYear()
    const sessions = await WorkSessionModel.find({
      userId: req.user.uid,
      startDate: { $gte: `${year}-01-01T00:00:00`, $lt: `${year + 1}-01-01T00:00:00` },
    }).sort({ startDate: 1 })

    res.status(200).json(sessions)
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: "Server error" })
  }
})

router.post("/add-work-session", authMiddleware, async (req: AuthRequest, res) => {
  try {
    if (!req.user) return res.status(401).json({ error: "Unauthorized" })

    const validationError = validateSession(req.body)
    if (validationError) return res.status(400).json({ error: validationError })

    const startDate = normalize(req.body.startDate)
    const endDate = normalize(req.body.endDate)

    if (await findOverlap(req.user.uid, startDate, endDate)) {
      return res.status(409).json({ error: "Interval overlaps an existing one" })
    }

    const session = await WorkSessionModel.create({ userId: req.user.uid, startDate, endDate })
    res.status(201).json(session)
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: "Server error" })
  }
})

router.post("/update-work-session", authMiddleware, async (req: AuthRequest, res) => {
  try {
    if (!req.user) return res.status(401).json({ error: "Unauthorized" })

    const { sessionId } = req.body
    if (!sessionId || !isValidObjectId(sessionId)) {
      return res.status(400).json({ error: "Valid sessionId is required" })
    }

    const validationError = validateSession(req.body)
    if (validationError) return res.status(400).json({ error: validationError })

    const startDate = normalize(req.body.startDate)
    const endDate = normalize(req.body.endDate)

    if (await findOverlap(req.user.uid, startDate, endDate, sessionId)) {
      return res.status(409).json({ error: "Interval overlaps an existing one" })
    }

    const session = await WorkSessionModel.findOneAndUpdate(
      { _id: sessionId, userId: req.user.uid },
      { $set: { startDate, endDate } },
      { new: true, runValidators: true }
    )
    if (!session) return res.status(404).json({ error: "Session not found" })

    res.status(200).json(session)
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: "Server error" })
  }
})

router.delete("/delete-work-session/:sessionId", authMiddleware, async (req: AuthRequest, res) => {
  try {
    if (!req.user) return res.status(401).json({ error: "Unauthorized" })

    const { sessionId } = req.params
    if (!isValidObjectId(sessionId)) return res.status(400).json({ error: "Invalid sessionId" })

    const result = await WorkSessionModel.deleteOne({ _id: sessionId, userId: req.user.uid })
    if (result.deletedCount === 0) return res.status(404).json({ error: "Session not found" })

    res.status(200).json({ _id: sessionId })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: "Server error" })
  }
})

router.get("/work-settings", authMiddleware, async (req: AuthRequest, res) => {
  try {
    if (!req.user) return res.status(401).json({ error: "Unauthorized" })

    const year = Number(req.query.year) || new Date().getFullYear()
    const settings = await WorkSettingsModel.findOne({ userId: req.user.uid, year })

    res.status(200).json(settings) // null dacă nu există
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: "Server error" })
  }
})

router.post("/save-work-settings", authMiddleware, async (req: AuthRequest, res) => {
  try {
    if (!req.user) return res.status(401).json({ error: "Unauthorized" })

    const { year, workingDaysOverride = null } = req.body
    if (!year) return res.status(400).json({ error: "year is required" })
    if (
      workingDaysOverride !== null &&
      (!Number.isInteger(workingDaysOverride) || workingDaysOverride < 0 || workingDaysOverride > 366)
    ) {
      return res.status(400).json({ error: "workingDaysOverride must be between 0 and 366" })
    }

    const settings = await WorkSettingsModel.findOneAndUpdate(
      { userId: req.user.uid, year },
      { $set: { workingDaysOverride } },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
    )

    res.status(200).json(settings)
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: "Server error" })
  }
})

export default router