import { useEffect, useMemo, useState } from "react"
import { AlertTriangle, CalendarCheck, CalendarOff, Clock, Pencil, PencilOff, Plus, Save, Trash2 } from "lucide-react"
import Calendar, { type CalendarValue } from "@/components/calendar"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { addDays, dateKey, normalizeCalendarValue, toLocalISOString } from "@/lib/utils"
import type { WorkSession } from "@/types"
import {
  useAddWorkSession, useDeleteWorkSession, useGetWorkSessions, useGetWorkSettings,
  usePublicHolidays, useSaveWorkSettings, useUpdateWorkSession,
} from "@/hooks/useWorkLog"

const year = new Date().getFullYear()

const QUARTERS = [
  { id: "q0", label: "Q1", months: "Jan – Mar" },
  { id: "q1", label: "Q2", months: "Apr – Jun" },
  { id: "q2", label: "Q3", months: "Jul – Sep" },
  { id: "q3", label: "Q4", months: "Oct – Dec" },
]

const currentQuarter = Math.floor(new Date().getMonth() / 3)

const OFFICE_DAYS_PER_WEEK = 2
const HOURS_PER_OFFICE_DAY = 8
const HALF_DAY_HOURS = 4
const WEEKLY_TARGET = OFFICE_DAYS_PER_WEEK * HOURS_PER_OFFICE_DAY + HALF_DAY_HOURS // 20h

const formatHours = (h: number) => `${Number.isInteger(h) ? h : h.toFixed(1)}h`
const formatBalance = (h: number) => {
  const rounded = Math.round(h * 10) / 10
  return `${rounded > 0 ? "+" : ""}${formatHours(rounded)}`
}

const makeDate = (hour: number) => {
  const d = new Date()
  d.setHours(hour, 0, 0, 0)
  return d
}

const fmt = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })

const minutesBetween = (a: string, b: string) =>
  Math.round((new Date(b).getTime() - new Date(a).getTime()) / 60000)

const formatDuration = (minutes: number) => `${Math.floor(minutes / 60)}h ${minutes % 60}m`

export default function WorkHoursPage() {
  // add form
  const [startDate, setStartDate] = useState<Date>(makeDate(9))
  const [endDate, setEndDate] = useState<Date>(makeDate(18))

  // inline edit
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editStart, setEditStart] = useState<Date>(makeDate(9))
  const [editEnd, setEditEnd] = useState<Date>(makeDate(18))

  const [manualWorkingDays, setManualWorkingDays] = useState("")

  const { data: sessions = [] } = useGetWorkSessions(year)
  const { data: settings } = useGetWorkSettings(year)
  const { data: holidays = [], isLoading: holidaysLoading } = usePublicHolidays(year)

  const addMutation = useAddWorkSession()
  const updateMutation = useUpdateWorkSession()
  const deleteMutation = useDeleteWorkSession()
  const saveSettings = useSaveWorkSettings()

  useEffect(() => {
    if (settings) {
      setManualWorkingDays(settings.workingDaysOverride !== null ? String(settings.workingDaysOverride) : "")
    }
  }, [settings])

  const holidaySet = useMemo(() => new Set(holidays.map((h) => h.date)), [holidays])
  const isWeekday = (d: Date) => d.getDay() !== 0 && d.getDay() !== 6
  const isWorkingDay = (d: Date) => isWeekday(d) && !holidaySet.has(dateKey(d))

  const handleDateChange = (setter: (d: Date) => void) => (val: CalendarValue) => {
    const normalized = normalizeCalendarValue(val)
    if (normalized instanceof Date) setter(normalized)
  }

  // ---------- add form ----------
  const formError = endDate < startDate ? "End date must be after start date." : ""

  const resetForm = () => {
    setStartDate(makeDate(9))
    setEndDate(makeDate(18))
    addMutation.reset()
  }

  const handleAdd = () => {
    if (formError) return
    addMutation.mutate(
      { startDate: toLocalISOString(startDate), endDate: toLocalISOString(endDate) },
      { onSuccess: resetForm }
    )
  }

  // ---------- inline edit ----------
  const editError = editingId && editEnd < editStart ? "End date must be after start date." : ""

  const handleEdit = (s: WorkSession) => {
    setEditingId(s._id)
    setEditStart(new Date(s.startDate))
    setEditEnd(new Date(s.endDate))
    updateMutation.reset()
  }

  const cancelEdit = () => {
    setEditingId(null)
    updateMutation.reset()
  }

  const handleSaveEdit = () => {
    if (!editingId || editError) return
    updateMutation.mutate(
      { sessionId: editingId, startDate: toLocalISOString(editStart), endDate: toLocalISOString(editEnd) },
      { onSuccess: cancelEdit }
    )
  }

  const handleDelete = (s: WorkSession) => {
    deleteMutation.mutate(s._id, { onSuccess: () => editingId === s._id && cancelEdit() })
  }

  // ---------- statistics ----------
  const workedDayKeys = (s: WorkSession) => {
    const st = new Date(s.startDate)
    const en = new Date(s.endDate)
    const endDay = new Date(en.getFullYear(), en.getMonth(), en.getDate())
    const keys: string[] = []
    for (let d = new Date(st.getFullYear(), st.getMonth(), st.getDate()); d <= endDay; d = addDays(d, 1)) {
      if (isWorkingDay(d)) keys.push(dateKey(d))
    }
    return keys
  }

  const yearStats = useMemo(() => {
    let working = 0, total = 0, weekends = 0, legalHolidays = 0
    const last = new Date(year, 11, 31)
    for (let d = new Date(year, 0, 1); d <= last; d = addDays(d, 1)) {
      total++
      if (!isWeekday(d)) weekends++
      else if (holidaySet.has(dateKey(d))) legalHolidays++
      if (isWorkingDay(d)) working++
    }
    return { working, total, weekends, legalHolidays }
  }, [holidaySet])

  // Required hours: each week needs WEEKLY_TARGET hours, capped by the working days actually
  // available in that week (public holidays reduce it). Hours are spread over the week's
  // working days so they can be assigned to quarters when a week straddles two of them.
  const requiredHours = useMemo(() => {
    const perQuarter = [0, 0, 0, 0]
    let weeks = 0

    const yearStart = new Date(year, 0, 1)
    const yearEnd = new Date(year, 11, 31)
    let monday = addDays(yearStart, -((yearStart.getDay() + 6) % 7)) // Monday of the week containing Jan 1

    while (monday <= yearEnd) {
      const days: Date[] = []
      for (let i = 0; i < 7; i++) {
        const d = addDays(monday, i)
        if (d >= yearStart && d <= yearEnd && isWorkingDay(d)) days.push(d)
      }

      if (days.length > 0) {
        weeks++
        const target = Math.min(WEEKLY_TARGET, days.length * HOURS_PER_OFFICE_DAY)
        const perDay = target / days.length
        days.forEach((d) => {
          perQuarter[Math.floor(d.getMonth() / 3)] += perDay
        })
      }
      monday = addDays(monday, 7)
    }

    return { total: perQuarter.reduce((a, b) => a + b, 0), perQuarter, weeks }
  }, [holidaySet])

  const manualNumber = manualWorkingDays === "" ? null : Number(manualWorkingDays)
  const manualValid =
    manualNumber !== null && Number.isInteger(manualNumber) && manualNumber >= 0 && manualNumber <= yearStats.total
  const manualInvalid = manualWorkingDays !== "" && !manualValid

  const workingDaysInYear = manualValid ? manualNumber! : yearStats.working
  const nonWorkingDaysInYear = yearStats.total - workingDaysInYear

  // Totals across all intervals; count each workday only once.
  const totals = useMemo(() => {
    let totalMinutes = 0
    const workedDays = new Set<string>()
    sessions.forEach((s) => {
      totalMinutes += minutesBetween(s.startDate, s.endDate)
      workedDayKeys(s).forEach((k) => workedDays.add(k))
    })
    return { totalMinutes, workedDays: workedDays.size }
  }, [sessions, holidaySet])

  // Per quarter (a session belongs to the quarter in which it starts)
  const quarterData = useMemo(
    () =>
      QUARTERS.map((q, qi) => {
        const last = new Date(year, qi * 3 + 3, 0)
        let working = 0
        let legalHolidays = 0
        for (let d = new Date(year, qi * 3, 1); d <= last; d = addDays(d, 1)) {
          if (isWorkingDay(d)) working++
          else if (isWeekday(d) && holidaySet.has(dateKey(d))) legalHolidays++
        }

        const qSessions = sessions.filter((s) => Math.floor(new Date(s.startDate).getMonth() / 3) === qi)
        let totalMinutes = 0
        const workedDays = new Set<string>()
        qSessions.forEach((s) => {
          totalMinutes += minutesBetween(s.startDate, s.endDate)
          workedDayKeys(s).forEach((k) => workedDays.add(k))
        })
        return {
          ...q,
          sessions: qSessions,
          totalMinutes,
          workedDays: workedDays.size,
          working,
          legalHolidays,
          required: requiredHours.perQuarter[qi],
        }
      }),
    [sessions, holidaySet, requiredHours]
  )

  const stats = [
    {
      label: "Hours worked",
      icon: Clock,
      value: formatDuration(totals.totalMinutes),
      sub: `${(totals.totalMinutes / 60).toFixed(2)} hours across ${sessions.length} ${sessions.length === 1 ? "session" : "sessions"}`,
      tone: "border-background bg-background/70",
    },
    {
      label: "Days worked",
      icon: CalendarCheck,
      value: totals.workedDays,
      sub: "Distinct working days (excluding weekends and public holidays)",
      tone: "border-background bg-background/70",
    },
    {
      label: `Required hours in ${year}`,
      icon: Clock,
      value: holidaysLoading ? "..." : formatHours(requiredHours.total),
      sub: `${requiredHours.weeks} weeks · ${OFFICE_DAYS_PER_WEEK} days × ${HOURS_PER_OFFICE_DAY}h + ${HALF_DAY_HOURS}h per week`,
      tone: "border-background bg-background/70",
    },
    {
      label: "Balance",
      icon: Clock,
      value: holidaysLoading ? "..." : formatBalance(totals.totalMinutes / 60 - requiredHours.total),
      sub: "Hours worked minus required hours (negative = still to go)",
      tone: "border-background bg-background/70",
    },
    {
      label: `Working days in ${year}`,
      icon: CalendarCheck,
      value: holidaysLoading ? "..." : workingDaysInYear,
      sub: manualValid ? "Set manually" : "Calculated automatically",
      tone: "border-background bg-background/70",
    },
    {
      label: `Public holidays in ${year}`,
      icon: CalendarOff,
      value: holidaysLoading ? "..." : yearStats.legalHolidays,
      sub: "Public holidays that fall on weekdays",
      tone: "border-background bg-background/70",
    },
    {
      label: `Weekend days in ${year}`,
      icon: CalendarOff,
      value: yearStats.weekends,
      sub: "Saturdays and Sundays",
      tone: "border-background bg-background/70",
    },
    {
      label: `Non-working days in ${year}`,
      icon: CalendarOff,
      value: holidaysLoading ? "..." : nonWorkingDaysInYear,
      sub: `Out of ${yearStats.total} days this year`,
      tone: "border-background bg-background/70",
    },
  ]

  // ---------- one session row (normal / editing) ----------
  const renderSession = (s: WorkSession) => {
    if (editingId === s._id) {
      return (
        <li key={s._id} className="flex justify-between gap-3 rounded-lg border border-primary/50 bg-muted/40 p-3">
          <div className="flex items-center gap-2">
            <Calendar
              value={editStart}
              onChange={handleDateChange(setEditStart)}
              selectionMode="single"
              desc="Select start date and time"
              showTime
              inline
              showWeek
            />
            <span className="text-muted-foreground">→</span>
            <Calendar
              value={editEnd}
              onChange={handleDateChange(setEditEnd)}
              selectionMode="single"
              desc="Select end date and time"
              showTime
              inline
              showWeek
            />
          </div>

          {editError && (
            <p className="flex items-center gap-2 text-sm text-red-600">
              <AlertTriangle className="h-4 w-4" /> {editError}
            </p>
          )}
          {updateMutation.error && (
            <p className="text-sm text-red-600">{(updateMutation.error as Error).message}</p>
          )}

          <div className="flex gap-2">
            <Button onClick={handleSaveEdit} disabled={!!editError || updateMutation.isPending}>
              <Save className="h-4 w-4" />
              {updateMutation.isPending ? "Saving..." : ""}
            </Button>
            <Button variant="outlineDestructive" onClick={cancelEdit}>
              <PencilOff className="h-4 w-4" />
            </Button>
          </div>
        </li>
      )
    }

    return (
      <li key={s._id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3">
        <div>
          <div className="text-sm font-medium">
            {fmt(s.startDate)} → {fmt(s.endDate)}
          </div>
          <div className="text-xs text-muted-foreground">
            {formatDuration(minutesBetween(s.startDate, s.endDate))}
          </div>
        </div>
        <div className="flex gap-1">
          <Button type="button" variant="outline" onClick={() => handleEdit(s)}>
            <Pencil className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => handleDelete(s)}
            disabled={deleteMutation.isPending}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </li>
    )
  }

  return (
    <div className="w-full p-4 flex flex-col gap-4 max-h-[80dvh] overflow-y-auto">
      {/* Add form */}
      <Card>
        <CardHeader>
          <CardTitle>Add work session</CardTitle>
          <CardDescription>Set the start and end dates and times, lunch break it is includes.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label>Start</Label>
              <Calendar
                value={startDate}
                onChange={handleDateChange(setStartDate)}
                selectionMode="single"
                desc="Select start date and time"
                showTime
                inline
                showWeek
              />
            </div>
            <div className="grid gap-2">
              <Label>End</Label>
              <Calendar
                value={endDate}
                onChange={handleDateChange(setEndDate)}
                selectionMode="single"
                desc="Select end date and time"
                showTime
                inline
                showWeek
              />
            </div>
          </div>

          {formError && (
            <p className="flex items-center gap-2 text-sm text-red-600">
              <AlertTriangle className="h-4 w-4" /> {formError}
            </p>
          )}
          {addMutation.error && <p className="text-sm text-red-600">{(addMutation.error as Error).message}</p>}

          <Button onClick={handleAdd} disabled={!!formError || addMutation.isPending}>
            <Plus className="mr-2 h-4 w-4" />
            {addMutation.isPending ? "Saving..." : "Add interval"}
          </Button>
        </CardContent>
      </Card>

      {/* Sessions by quarter */}
      <div className="flex flex-col gap-3">
        <div>
          <h2 className="text-lg font-semibold">Sessions recorded in {year}</h2>
          <p className="text-sm text-muted-foreground">
            Grouped by quarter. You can edit or delete any session if needed.
          </p>
        </div>

        {deleteMutation.error && (
          <p className="text-sm text-red-600">{(deleteMutation.error as Error).message}</p>
        )}

        <Accordion type="multiple" defaultValue={[`q${currentQuarter}`]} className="flex flex-col gap-3">
          {quarterData.map((q, qi) => (
            <AccordionItem key={q.id} value={q.id} className="rounded-xl border bg-card px-4 shadow-sm">
              <AccordionTrigger className="hover:no-underline">
                <div className="flex flex-1 items-center justify-between gap-2 pr-2">
                  <div className="text-left">
                    <div className="flex items-center gap-2 font-semibold">
                      {q.label} {year}
                      {qi === currentQuarter && (
                        <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                          Current
                        </span>
                      )}
                    </div>
                    <div className="text-xs font-normal text-muted-foreground">{q.months}</div>
                  </div>
                  <div className="text-right text-sm font-normal text-muted-foreground">
                    {formatDuration(q.totalMinutes)} · {q.sessions.length}{" "}
                    {q.sessions.length === 1 ? "session" : "sessions"}
                  </div>
                </div>
              </AccordionTrigger>

              <AccordionContent className="space-y-3">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-6">
                  {[
                    { label: "Hours worked", value: formatDuration(q.totalMinutes) },
                    { label: "Required hours", value: holidaysLoading ? "..." : formatHours(q.required) },
                    { label: "Balance", value: holidaysLoading ? "..." : formatBalance(q.totalMinutes / 60 - q.required) },
                    { label: "Days worked", value: q.workedDays },
                    { label: "Working days", value: holidaysLoading ? "..." : q.working },
                    { label: "Public holidays", value: holidaysLoading ? "..." : q.legalHolidays },
                  ].map(({ label, value }) => (
                    <div key={label} className="rounded-lg border bg-background/70 p-2">
                      <div className="text-xs text-muted-foreground">{label}</div>
                      <div className="text-lg font-bold">{value}</div>
                    </div>
                  ))}
                </div>

                {q.sessions.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No sessions in this quarter.</p>
                ) : (
                  <ul className="space-y-2 max-h-[20dvh] overflow-y-auto">{q.sessions.map(renderSession)}</ul>
                )}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>

      {/* Summary */}
      <Card>
        <CardHeader>
          <CardTitle>{year} summary</CardTitle>
          <CardDescription>Totals for all sessions and yearly statistics</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            {stats.map(({ label, icon: Icon, value, sub, tone }) => (
              <div key={label} className={`rounded-xl border p-4 ${tone}`}>
                <div className="flex items-center gap-2 text-sm">
                  <Icon className="h-4 w-4" /> {label}
                </div>
                <div className="mt-1 text-3xl font-bold">{value}</div>
                <div className="mt-1 text-xs opacity-80">{sub}</div>
              </div>
            ))}
          </div>

          <div className="grid gap-2 border-t pt-4">
            <Label htmlFor="workingDays">Working days in {year} (optional)</Label>
            <div className="flex gap-2">
              <Input
                id="workingDays"
                type="number"
                min={0}
                max={yearStats.total}
                placeholder={`Automatically calculated: ${yearStats.working}`}
                value={manualWorkingDays}
                onChange={(e) => setManualWorkingDays(e.target.value)}
              />
              <Button
                variant="outline"
                disabled={manualInvalid || saveSettings.isPending}
                onClick={() =>
                  saveSettings.mutate({ year, workingDaysOverride: manualValid ? manualNumber : null })
                }
              >
                {saveSettings.isPending ? "Saving..." : "Save"}
              </Button>
            </div>
            {manualInvalid && <p className="text-xs text-red-600">Invalid value (0–{yearStats.total})</p>}
            <p className="text-xs text-muted-foreground">Leave blank to calculate automatically.</p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}