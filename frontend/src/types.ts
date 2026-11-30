export const Status = {
  NEW: 'new',
  IN_PROGRESS: 'in progress',
  COMPLETED: 'completed'
} as const;

export type Status = (typeof Status)[keyof typeof Status]

export type SubTaskWithParent = Task & {
  parentName: string
}

export type ChecklistItem = {
  label: string
  checked: boolean
}

export type Task = {
  _id?: string,
  task_name: string,
  status: Status,
  start_date: string,
  end_date: string,
  description: string,
  checklist?: ChecklistItem[]
}

export interface DailyTasks {
  _id: string,
  name: string,
  date: string,
  status: Status
  description: string,
  tasks: Task[],
  userId?: string
}

export type DailyTasksRow = DailyTasks & { id: string }

export interface WorkSession {
  _id: string
  startDate: string
  endDate: string
}

export interface WorkSettings {
  year: number
  workingDaysOverride: number | null
}

export interface PublicHoliday {
  date: string // YYYY-MM-DD
  name: string
}

export interface OpenHolidayName {
  language: string
  text: string
}

export interface OpenHoliday {
  id: string
  startDate: string // "YYYY-MM-DD"
  endDate: string // "YYYY-MM-DD", egal cu startDate pentru sărbătorile de o zi
  type: string // "Public", "Bank", "School" etc.
  name: OpenHolidayName[]
  nationwide?: boolean
}