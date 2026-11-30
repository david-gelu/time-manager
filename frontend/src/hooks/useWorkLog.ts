// src/hooks/useWorkLog.ts
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import type { PublicHoliday, WorkSession, WorkSettings } from "@/types"
import {
  addWorkSession, deleteWorkSession, getPublicHolidays, getWorkSessions,
  getWorkSettings, saveWorkSettings, updateWorkSession,
} from "@/lib/workLog"

export function useGetWorkSessions(year: number) {
  return useQuery<WorkSession[]>({
    queryKey: ["getWorkSessions", year],
    queryFn: () => getWorkSessions(year),
    staleTime: 0,
    refetchOnMount: "always",
  })
}

function useInvalidateSessions() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: ["getWorkSessions"] })
}

export function useAddWorkSession() {
  const invalidate = useInvalidateSessions()
  return useMutation({ mutationFn: addWorkSession, onSuccess: invalidate })
}

export function useUpdateWorkSession() {
  const invalidate = useInvalidateSessions()
  return useMutation({ mutationFn: updateWorkSession, onSuccess: invalidate })
}

export function useDeleteWorkSession() {
  const invalidate = useInvalidateSessions()
  return useMutation({ mutationFn: deleteWorkSession, onSuccess: invalidate })
}

export function useGetWorkSettings(year: number) {
  return useQuery<WorkSettings | null>({
    queryKey: ["getWorkSettings", year],
    queryFn: () => getWorkSettings(year),
    staleTime: 0,
  })
}

export function useSaveWorkSettings() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: saveWorkSettings,
    onSuccess: (data) => queryClient.setQueryData(["getWorkSettings", data.year], data),
  })
}

export function usePublicHolidays(year: number) {
  return useQuery<PublicHoliday[]>({
    queryKey: ["publicHolidays", "RO", year],
    queryFn: () => getPublicHolidays(year),
    staleTime: 1000 * 60 * 60 * 24,
  })
}