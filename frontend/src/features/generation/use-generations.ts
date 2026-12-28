import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef } from 'react'
import { dashboardKey } from '@/features/dashboard/use-dashboard'
import { generationService } from './generation-service'

export const generationsKey = (projectId: string) => ['generations', projectId] as const
export const POLL_MS = 3000

export function useGenerations(projectId: string) {
  const queryClient = useQueryClient()
  const query = useQuery({
    queryKey: generationsKey(projectId),
    queryFn: () => generationService.listForProject(projectId),
    refetchInterval: ({ state }) =>
      state.data?.some((g) => g.status === 'pending' || g.status === 'processing')
        ? POLL_MS
        : false,
  })

  const active = query.data?.filter((g) => ['pending', 'processing'].includes(g.status)).length
  const previous = useRef(active)
  useEffect(() => {
    // The dashboard counts finished images, so refresh it when jobs finish.
    if (previous.current && active !== previous.current) {
      void queryClient.invalidateQueries({ queryKey: dashboardKey })
    }
    previous.current = active
  }, [active, queryClient])

  return query
}

export const galleryKey = ['gallery'] as const

/** After any change to a result, refresh every view that shows it. */
export function useRefreshResults(projectId: string) {
  const queryClient = useQueryClient()
  return () =>
    Promise.all(
      [generationsKey(projectId), galleryKey, dashboardKey, ['projects']].map((queryKey) =>
        queryClient.invalidateQueries({ queryKey }),
      ),
    )
}
