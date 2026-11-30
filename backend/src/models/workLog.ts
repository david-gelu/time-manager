// models/WorkSession.ts
import { Schema, model, type Model } from "mongoose"

export interface WorkSession {
  userId: string
  startDate: string // "YYYY-MM-DDTHH:mm:ss" (local)
  endDate: string
}

type WorkSessionModel = Model<WorkSession>

const WorkSessionSchema = new Schema<WorkSession, WorkSessionModel>(
  {
    userId: { type: String, required: true },
    startDate: { type: String, required: true },
    endDate: { type: String, required: true },
  },
  { timestamps: true }
)

WorkSessionSchema.index({ userId: 1, startDate: 1 })

export const WorkSessionModel = model<WorkSession, WorkSessionModel>("WorkSession", WorkSessionSchema)


export interface WorkSettings {
  userId: string
  year: number
  workingDaysOverride: number | null
}

type WorkSettingsModel = Model<WorkSettings>

const WorkSettingsSchema = new Schema<WorkSettings, WorkSettingsModel>({
  userId: { type: String, required: true },
  year: { type: Number, required: true },
  workingDaysOverride: { type: Number, default: null, min: 0, max: 366 },
})

WorkSettingsSchema.index({ userId: 1, year: 1 }, { unique: true })

export const WorkSettingsModel = model<WorkSettings, WorkSettingsModel>("WorkSettings", WorkSettingsSchema)

export interface WorkLog {
  userId: string
  year: number
  startDate: string
  endDate: string
  workingDaysOverride: number | null
}

type WorkLogModel = Model<WorkLog>

const WorkLogSchema = new Schema<WorkLog, WorkLogModel>({
  userId: { type: String, required: true },
  year: { type: Number, required: true },
  startDate: { type: String, required: true },
  endDate: { type: String, required: true },
  workingDaysOverride: { type: Number, default: null, min: 0, max: 366 },
})

WorkLogSchema.index({ userId: 1, year: 1 }, { unique: true })

export const WorkLogModel = model<WorkLog, WorkLogModel>("WorkLog", WorkLogSchema)