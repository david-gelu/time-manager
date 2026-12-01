import { useCallback, useEffect, useMemo, useState } from "react"
import {
  AlertTriangle, CalendarCheck, CalendarOff, Clock, Pencil, PencilOff, Plus, Save, Trash2,
  type LucideIcon,
} from "lucide-react"
import Calendar, { type CalendarValue } from "@/components/calendar"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { addDays, dateKey, normalizeCalendarValue, toLocalISOString } from "@/lib/utils"
import type { PublicHoliday, WorkSession } from "@/types"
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

// Office attendance rule
const OFFICE_DAYS_PER_WEEK = 2
const HOURS_PER_OFFICE_DAY = 8
const HALF_DAY_HOURS = 4
const WEEKLY_TARGET = OFFICE_DAYS_PER_WEEK * HOURS_PER_OFFICE_DAY + HALF_DAY_HOURS // 20h

const STAT_TONE = "border-background bg-background/70"

interface WeekRow {
  key: string
  start: Date
  end: Date
  quarter: number
  minutes: number
  sessions: WorkSession[]
  isCurrent: boolean
}

interface StatItem {
  label: string
  value: string | number
  sub?: string
  icon: LucideIcon
}

interface Tile {
  label: string
  value: string | number
  sub?: string,
  isCurrent?: boolean
}
// ---------- pure helpers ----------
const isWeekday = (d: Date) => d.getDay() !== 0 && d.getDay() !== 6

const fmtDay = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short" })

const mondayOf = (d: Date) => {
  const m = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  return addDays(m, -((m.getDay() + 6) % 7))
}

const fmt = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })

const makeDate = (hour: number) => {
  const d = new Date()
  d.setHours(hour, 0, 0, 0)
  return d
}

const minutesBetween = (a: string, b: string) =>
  Math.round((new Date(b).getTime() - new Date(a).getTime()) / 60000)

const formatDuration = (minutes: number) => `${Math.floor(minutes / 60)}h ${minutes % 60}m`

const formatHours = (h: number) => `${Number.isInteger(h) ? h : h.toFixed(1)}h`

const formatBalance = (h: number) => {
  const rounded = Math.round(h * 10) / 10
  return `${rounded > 0 ? "+" : ""}${formatHours(rounded)}`
}

// Orthodox Easter (Meeus algorithm, Julian -> Gregorian, valid 1900–2099)
const orthodoxEaster = (y: number): Date => {
  const a = y % 4
  const b = y % 7
  const c = y % 19
  const d = (19 * c + 15) % 30
  const e = (2 * a + 4 * b - d + 34) % 7
  const month = Math.floor((d + e + 114) / 31)
  const day = ((d + e + 114) % 31) + 1
  return addDays(new Date(y, month - 1, day), 13)
}

// Romanian public holidays (Labour Code, art. 139) – local fallback when the API is unavailable
const getRomanianHolidays = (y: number): PublicHoliday[] => {
  const easter = orthodoxEaster(y)

  const epiphany: [Date, string][] =
    y >= 2025
      ? [
        [new Date(y, 0, 6), "Epiphany"],
        [new Date(y, 0, 7), "St. John the Baptist"],
      ]
      : []

  const entries: [Date, string][] = [
    [new Date(y, 0, 1), "New Year's Day"],
    [new Date(y, 0, 2), "Second Day of New Year"],
    ...epiphany,
    [new Date(y, 0, 24), "Union of the Principalities Day"],
    [addDays(easter, -2), "Good Friday"],
    [easter, "Orthodox Easter"],
    [addDays(easter, 1), "Orthodox Easter Monday"],
    [new Date(y, 4, 1), "Labour Day"],
    [new Date(y, 5, 1), "Children's Day"],
    [addDays(easter, 49), "Orthodox Pentecost"],
    [addDays(easter, 50), "Orthodox Whit Monday"],
    [new Date(y, 7, 15), "Dormition of the Mother of God"],
    [new Date(y, 10, 30), "St. Andrew's Day"],
    [new Date(y, 11, 1), "National Day of Romania"],
    [new Date(y, 11, 25), "Christmas Day"],
    [new Date(y, 11, 26), "Second Day of Christmas"],
  ]

  const map = new Map<string, string>()
  entries.forEach(([d, name]) => {
    const k = dateKey(d)
    const existing = map.get(k)
    map.set(k, existing ? `${existing} / ${name}` : name)
  })

  return [...map.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, name]) => ({ date, name }))
}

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
  const { data: apiHolidays, isLoading: holidaysLoading } = usePublicHolidays(year)

  const addMutation = useAddWorkSession()
  const updateMutation = useUpdateWorkSession()
  const deleteMutation = useDeleteWorkSession()
  const saveSettings = useSaveWorkSettings()

  useEffect(() => {
    if (settings) {
      setManualWorkingDays(settings.workingDaysOverride !== null ? String(settings.workingDaysOverride) : "")
    }
  }, [settings])

  // API holidays, with local fallback if the API fails or returns nothing
  const holidays = useMemo<PublicHoliday[]>(
    () => (apiHolidays && apiHolidays.length > 0 ? apiHolidays : getRomanianHolidays(year)),
    [apiHolidays]
  )

  const holidaySet = useMemo(() => new Set(holidays.map((h) => h.date)), [holidays])

  const isWorkingDay = useCallback(
    (d: Date) => isWeekday(d) && !holidaySet.has(dateKey(d)),
    [holidaySet]
  )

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
  const workedDayKeys = useCallback(
    (s: WorkSession): string[] => {
      const st = new Date(s.startDate)
      const en = new Date(s.endDate)
      const endDay = new Date(en.getFullYear(), en.getMonth(), en.getDate())
      const keys: string[] = []
      for (let d = new Date(st.getFullYear(), st.getMonth(), st.getDate()); d <= endDay; d = addDays(d, 1)) {
        if (isWorkingDay(d)) keys.push(dateKey(d))
      }
      return keys
    },
    [isWorkingDay]
  )

  const yearStats = useMemo(() => {
    let working = 0
    let total = 0
    let weekends = 0
    let legalHolidays = 0
    const last = new Date(year, 11, 31)
    for (let d = new Date(year, 0, 1); d <= last; d = addDays(d, 1)) {
      total++
      if (!isWeekday(d)) weekends++
      else if (holidaySet.has(dateKey(d))) legalHolidays++
      if (isWorkingDay(d)) working++
    }
    return { working, total, weekends, legalHolidays }
  }, [holidaySet, isWorkingDay])

  // Required hours = WEEKLY_TARGET × number of weeks in the quarter.
  // A week belongs to the quarter in which its Monday falls (every quarter gets whole weeks).
  const requiredHours = useMemo(() => {
    const perQuarter = [0, 0, 0, 0]
    const weeksPerQuarter = [0, 0, 0, 0]

    const yearStart = new Date(year, 0, 1)
    const yearEnd = new Date(year, 11, 31)
    let monday = addDays(yearStart, (8 - yearStart.getDay()) % 7) // first Monday on or after Jan 1

    while (monday <= yearEnd) {
      const q = Math.floor(monday.getMonth() / 3)
      weeksPerQuarter[q]++
      perQuarter[q] += WEEKLY_TARGET
      monday = addDays(monday, 7)
    }

    const weeks = weeksPerQuarter.reduce((a, b) => a + b, 0)
    return { total: weeks * WEEKLY_TARGET, perQuarter, weeksPerQuarter, weeks }
  }, [])

  const manualNumber = manualWorkingDays === "" ? null : Number(manualWorkingDays)
  const manualOverride: number | null =
    manualNumber !== null && Number.isInteger(manualNumber) && manualNumber >= 0 && manualNumber <= yearStats.total
      ? manualNumber
      : null
  const manualInvalid = manualWorkingDays !== "" && manualOverride === null

  const workingDaysInYear = manualOverride ?? yearStats.working
  const nonWorkingDaysInYear = yearStats.total - workingDaysInYear

  // Totals across all sessions; each worked day is counted once.
  const totals = useMemo(() => {
    let totalMinutes = 0
    const workedDays = new Set<string>()
    sessions.forEach((s) => {
      totalMinutes += minutesBetween(s.startDate, s.endDate)
      workedDayKeys(s).forEach((k) => workedDays.add(k))
    })
    return { totalMinutes, workedDays: workedDays.size }
  }, [sessions, workedDayKeys])

  // Every week of the year (Monday–Sunday) with the sessions that start in it.
  const weeklyData = useMemo<WeekRow[]>(() => {
    const yearStart = new Date(year, 0, 1)
    const yearEnd = new Date(year, 11, 31)
    const firstMonday = addDays(yearStart, (8 - yearStart.getDay()) % 7)
    const currentWeekKey = dateKey(mondayOf(new Date()))

    const weeks: WeekRow[] = []
    for (let m = firstMonday; m <= yearEnd; m = addDays(m, 7)) {
      weeks.push({
        key: dateKey(m),
        start: m,
        end: addDays(m, 6),
        quarter: Math.floor(m.getMonth() / 3),
        minutes: 0,
        sessions: [],
        isCurrent: dateKey(m) === currentWeekKey,
      })
    }

    const byKey = new Map(weeks.map((w) => [w.key, w]))
    sessions.forEach((s) => {
      let m = mondayOf(new Date(s.startDate))
      if (m < firstMonday) m = firstMonday // Jan 1–4 belong to the first counted week
      const week = byKey.get(dateKey(m))
      if (week) {
        week.minutes += minutesBetween(s.startDate, s.endDate)
        week.sessions.push(s)
      }
    })

    return weeks
  }, [sessions])

  // Per quarter (a session belongs to the week in which it starts)
  const quarterData = useMemo(
    () =>
      QUARTERS.map((q, qi) => {
        const weekRows = weeklyData.filter((w) => w.quarter === qi)

        // working days / holidays over the SAME whole weeks used for hours (clipped to the year).
        // The first week of the year also covers Jan 1–4, which come before the first Monday.
        let working = 0
        let legalHolidays = 0
        weekRows.forEach((w, wi) => {
          const from = qi === 0 && wi === 0 ? new Date(year, 0, 1) : w.start
          for (let d = from; d <= w.end; d = addDays(d, 1)) {
            if (d.getFullYear() !== year) continue
            if (isWorkingDay(d)) working++
            else if (isWeekday(d) && holidaySet.has(dateKey(d))) legalHolidays++
          }
        })

        const qSessions = weekRows.flatMap((w) => w.sessions)
        let totalMinutes = 0
        const workedDays = new Set<string>()
        qSessions.forEach((s) => {
          totalMinutes += minutesBetween(s.startDate, s.endDate)
          workedDayKeys(s).forEach((k) => workedDays.add(k))
        })

        const currentWeek = weekRows.find((w) => w.isCurrent)
        const weekH = currentWeek ? currentWeek.minutes / 60 : 0

        const weekTiles: Tile[] = weekRows.map((w) => {
          const h = w.minutes / 60
          return {
            label: `${fmtDay(w.start)} – ${fmtDay(w.end)}`,
            value: `${formatHours(h)} / ${WEEKLY_TARGET}h`,
            sub: h < WEEKLY_TARGET ? `${formatHours(WEEKLY_TARGET - h)} remaining` : "Done",
            isCurrent: w.isCurrent,
          }
        })

        const tiles: Tile[] = [
          { label: "Hours worked", value: formatDuration(totalMinutes) },
          {
            label: "Required hours",
            value: formatHours(requiredHours.perQuarter[qi]),
            sub: `${requiredHours.weeksPerQuarter[qi]} weeks × ${WEEKLY_TARGET}h`,
          },
          ...(currentWeek
            ? [
              {
                label: `Current week ${fmtDay(currentWeek.start)} – ${fmtDay(currentWeek.end)}`,
                value: `${formatHours(weekH)} / ${WEEKLY_TARGET}h`,
                sub: weekH < WEEKLY_TARGET ? `${formatHours(WEEKLY_TARGET - weekH)} remaining` : "Done",
              },
            ]
            : []),
          { label: "Days worked", value: workedDays.size },
          { label: "Working days", value: holidaysLoading ? "..." : working },
          { label: "Public holidays", value: holidaysLoading ? "..." : legalHolidays },
        ]

        return { ...q, sessions: qSessions, totalMinutes, tiles, weekTiles, requiredHours }
      }),
    [weeklyData, holidaySet, holidaysLoading, isWorkingDay, workedDayKeys]
  )

  const stats: StatItem[] = [
    {
      label: "Hours worked",
      icon: Clock,
      value: formatDuration(totals.totalMinutes),
      sub: `${(totals.totalMinutes / 60).toFixed(2)} hours across ${sessions.length} ${sessions.length === 1 ? "session" : "sessions"}`,
    },
    {
      label: "Days worked",
      icon: CalendarCheck,
      value: totals.workedDays,
      sub: "Distinct working days (excluding weekends and public holidays)",
    },
    {
      label: `Required hours in ${year}`,
      icon: Clock,
      value: formatHours(requiredHours.total),
      sub: `${requiredHours.weeks} weeks × ${WEEKLY_TARGET}h per week`,
    },
    {
      label: "Balance",
      icon: Clock,
      value: formatBalance(totals.totalMinutes / 60 - requiredHours.total),
      sub: "Hours worked minus required hours (negative = still to go)",
    },
    {
      label: `Working days in ${year}`,
      icon: CalendarCheck,
      value: holidaysLoading ? "..." : workingDaysInYear,
      sub: manualOverride !== null ? "Set manually" : "Calculated automatically",
    },
    {
      label: `Public holidays in ${year}`,
      icon: CalendarOff,
      value: holidaysLoading ? "..." : yearStats.legalHolidays,
      sub: "Public holidays that fall on weekdays",
    },
    {
      label: `Weekend days in ${year}`,
      icon: CalendarOff,
      value: yearStats.weekends,
      sub: "Saturdays and Sundays",
    },
    {
      label: `Non-working days in ${year}`,
      icon: CalendarOff,
      value: holidaysLoading ? "..." : nonWorkingDaysInYear,
      sub: `Out of ${yearStats.total} days this year`,
    },
  ]

  // ---------- one session row (normal / editing) ----------
  const renderSession = (s: WorkSession) => {
    if (editingId === s._id) {
      return (
        <li key={s._id} className="flex flex-col gap-2 rounded-lg border border-primary/50 bg-muted/40 p-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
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

            <div className="flex gap-2">
              <Button
                aria-label="Save changes"
                onClick={handleSaveEdit}
                disabled={!!editError || updateMutation.isPending}
              >
                <Save className="h-4 w-4" />
                {updateMutation.isPending ? "Saving..." : ""}
              </Button>
              <Button aria-label="Cancel editing" variant="outlineDestructive" onClick={cancelEdit}>
                <PencilOff className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {editError && (
            <p className="flex items-center gap-2 text-sm text-red-600">
              <AlertTriangle className="h-4 w-4" /> {editError}
            </p>
          )}
          {updateMutation.error && (
            <p className="text-sm text-red-600">{(updateMutation.error as Error).message}</p>
          )}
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
          <Button type="button" variant="outline" size="sm" aria-label="Edit session" onClick={() => handleEdit(s)}>
            <Pencil className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label="Delete session"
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
    <div className="w-full p-4 flex flex-col gap-4 max-h-[78dvh] overflow-y-auto">
      {/* Add form */}
      <Card>
        <CardHeader>
          <CardTitle>Add work session</CardTitle>
          <CardDescription>Set the start and end dates and times, lunch break it is includes.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-[2fr_2fr_1fr] items-end">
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
            <div className="grid gap-3">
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
            <Button onClick={handleAdd} disabled={!!formError || addMutation.isPending}>
              <Plus className="mr-2 h-4 w-4" />
              {addMutation.isPending ? "Saving..." : "Add interval"}
            </Button>
          </div>

          {formError && (
            <p className="flex items-center gap-2 text-sm text-red-600">
              <AlertTriangle className="h-4 w-4" /> {formError}
            </p>
          )}
          {addMutation.error && (
            <p className="text-sm text-red-600">{(addMutation.error as Error).message}</p>
          )}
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
                <div className="grid gap-2 sm:grid-cols-6">
                  {q.tiles.map(({ label, value, sub }) => (
                    <div key={label} className="rounded-lg border bg-background/70 p-2">
                      <div className="text-xs text-muted-foreground">{label}</div>
                      <div className="text-lg font-bold">{value}</div>
                      {sub && <div className="text-xs text-muted-foreground">{sub}</div>}
                    </div>
                  ))}
                </div>

                {q.sessions.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No sessions in this quarter.</p>
                ) : (
                  <ul className="space-y-2 max-h-[20dvh] overflow-y-auto">{q.sessions.map(renderSession)}</ul>
                )}

                <div className="grid sm:grid-cols-6 gap-2 max-h-[20dvh] overflow-y-auto">
                  {q.weekTiles.map(({ label, value, sub, isCurrent }) => (
                    <div key={label} className="rounded-lg border bg-background/70 p-2">
                      <div className="text-xs text-muted-foreground">
                        {label}
                        {isCurrent && (
                          <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                            Current
                          </span>
                        )}
                      </div>
                      <div className="text-lg font-bold">{value}</div>
                      {sub && <div className="text-xs text-muted-foreground">{sub}</div>}
                    </div>
                  ))}
                </div>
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
            {stats.map(({ label, icon: Icon, value, sub }) => (
              <div key={label} className={`rounded-xl border p-4 ${STAT_TONE}`}>
                <div className="flex items-center gap-2 text-sm">
                  <Icon className="h-4 w-4" /> {label}
                </div>
                <div className="mt-1 text-3xl font-bold">{value}</div>
                {sub && <div className="mt-1 text-xs opacity-80">{sub}</div>}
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
                onClick={() => saveSettings.mutate({ year, workingDaysOverride: manualOverride })}
              >
                {saveSettings.isPending ? "Saving..." : "Save"}
              </Button>
            </div>
            {manualInvalid && <p className="text-xs text-red-600">Invalid value (0–{yearStats.total})</p>}
            <p className="text-xs text-muted-foreground">Leave blank to calculate automatically.</p>
          </div>
        </CardContent>
      </Card>

      {/* Public holidays */}
      <Card>
        <CardHeader>
          <CardTitle>
            {year} public holidays ({holidays.length})
          </CardTitle>
          <CardDescription>Holidays that fall on a weekend don't reduce the working days.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-3">
            {holidays.map(({ date, name }) => {
              const d = new Date(`${date}T00:00:00`)
              return (
                <div key={date} className="rounded-xl border p-4">
                  <div className="font-medium">{name}</div>
                  <div className="mt-1 text-xs text-muted-foreground">
                    {d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "long" })}
                    {!isWeekday(d) && " · weekend"}
                  </div>
                </div>
              )
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}