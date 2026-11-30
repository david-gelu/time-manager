import type { OpenHoliday, PublicHoliday, WorkSession, WorkSettings } from "@/types"
import { addDays, dateKey, parseKey } from "./utils"
import apiFetch from "./apiClient"

export const getWorkSessions = (year: number) =>
  apiFetch<WorkSession[]>(`/work-sessions?year=${year}`)

export const addWorkSession = (data: { startDate: string; endDate: string }) =>
  apiFetch<WorkSession>("/add-work-session", { method: "POST", body: JSON.stringify(data) })

export const updateWorkSession = (data: { sessionId: string; startDate: string; endDate: string }) =>
  apiFetch<WorkSession>("/update-work-session", { method: "POST", body: JSON.stringify(data) })

export const deleteWorkSession = (sessionId: string) =>
  apiFetch<{ _id: string }>(`/delete-work-session/${sessionId}`, { method: "DELETE" })

export const getWorkSettings = (year: number) =>
  apiFetch<WorkSettings | null>(`/work-settings?year=${year}`)

export const saveWorkSettings = (data: WorkSettings) =>
  apiFetch<WorkSettings>("/save-work-settings", { method: "POST", body: JSON.stringify(data) })

export async function getPublicHolidays(year: number): Promise<PublicHoliday[]> {
  const res = await fetch(
    `https://openholidaysapi.org/PublicHolidays?countryIsoCode=RO&languageIsoCode=RO&validFrom=${year}-01-01&validTo=${year}-12-31`,
    { headers: { accept: "application/json" } }
  )
  if (!res.ok) throw new Error(`OpenHolidays error ${res.status}`)

  const data: OpenHoliday[] = await res.json()
  const list: PublicHoliday[] = []

  data
    .filter((h) => h.type === "Public")
    .forEach((h) => {
      const name = h.name.find((n) => n.language === "RO")?.text ?? h.name[0]?.text ?? "Sărbătoare"
      const end = parseKey(h.endDate || h.startDate)
      for (let d = parseKey(h.startDate); d <= end; d = addDays(d, 1)) {
        list.push({ date: dateKey(d), name })
      }
    })

  return list
}