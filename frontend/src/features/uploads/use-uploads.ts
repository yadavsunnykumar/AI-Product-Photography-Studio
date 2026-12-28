import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useState } from 'react'
import { dashboardKey } from '@/features/dashboard/use-dashboard'
import { projectKey } from '@/features/projects/use-project'
import { uploadService } from './upload-service'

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

/** Images need the auth header, so fetch them as blobs rather than using a plain <img src>. */
export function useImageUrl(imageId: string) {
  const { data, isError } = useQuery({
    queryKey: ['upload-content', imageId],
    queryFn: () => uploadService.content(imageId),
    staleTime: Infinity,
  })
  const [url, setUrl] = useState<string>()

  useEffect(() => {
    if (!data) return
    const next = URL.createObjectURL(data)
    setUrl(next)
    return () => URL.revokeObjectURL(next)
  }, [data])

  return { url, isError }
}
