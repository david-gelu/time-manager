import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function normalizeCalendarValue(value: any) {
  if (!value) return null;

  if (value instanceof Date) return value;

  if (Array.isArray(value)) {
    const filtered = value.filter((v): v is Date => v instanceof Date && v !== null);
    if (filtered.length === 0) return null;
    if (filtered.length === 1) return filtered[0];
    return filtered;
  }

  return null;
}

// src/lib/workDays.ts
const pad = (n: number) => String(n).padStart(2, "0")

export const dateKey = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

export const parseKey = (k: string) => {
  const [y, m, d] = k.split("-").map(Number)
  return new Date(y, m - 1, d)
}

export const addDays = (d: Date, n: number) => {
  const r = new Date(d)
  r.setDate(r.getDate() + n)
  return r
}

export const toLocalISOString = (date: Date) => {
  const tzOffset = date.getTimezoneOffset() * 60000
  return new Date(date.getTime() - tzOffset).toISOString().slice(0, 19)
}