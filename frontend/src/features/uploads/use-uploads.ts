import { useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'
import { dashboardKey } from '@/features/dashboard/use-dashboard'
import { projectKey } from '@/features/projects/use-project'

export function useRefreshUploads(projectId: string) {
  const queryClient = useQueryClient()
  return useCallback(
    () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: projectKey(projectId) }),
        queryClient.invalidateQueries({ queryKey: dashboardKey }),
      ]),
    [queryClient, projectId],
  )
}

