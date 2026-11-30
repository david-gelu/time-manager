import { Router } from "express"
import { authMiddleware, AuthRequest } from "../middleware/authMiddleware"
import { WorkLogModel } from "../models/workLog"

// routes/workLog.ts
const LOCAL_ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/

const router = Router()

router.get("/work-log", authMiddleware, async (req: AuthRequest, res) => {
  try {
    if (!req.user) return res.status(401).json({ error: "Unauthorized" })

    const year = Number(req.query.year) || new Date().getFullYear()
    const workLog = await WorkLogModel.findOne({ userId: req.user.uid, year })

    res.status(200).json(workLog) // null dacă nu există încă
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: "Server error" })
  }
})

router.post("/save-work-log", authMiddleware, async (req: AuthRequest, res) => {
  try {
    if (!req.user) return res.status(401).json({ error: "Unauthorized" })

    const { year, startDate, endDate, workingDaysOverride = null } = req.body

    if (!year || !startDate || !endDate) {
      return res.status(400).json({ error: "year, startDate and endDate are required" })
    }
    if (!LOCAL_ISO.test(startDate) || !LOCAL_ISO.test(endDate)) {
      return res.status(400).json({ error: "Invalid date format" })
    }
    if (new Date(endDate) < new Date(startDate)) {
      return res.status(400).json({ error: "End date must be after start date" })
    }
    if (
      workingDaysOverride !== null &&
      (!Number.isInteger(workingDaysOverride) || workingDaysOverride < 0 || workingDaysOverride > 366)
    ) {
      return res.status(400).json({ error: "workingDaysOverride must be between 0 and 366" })
    }

    const workLog = await WorkLogModel.findOneAndUpdate(
      { userId: req.user.uid, year },
      { $set: { startDate, endDate, workingDaysOverride } },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
    )

    res.status(200).json(workLog)
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: "Server error" })
  }
})