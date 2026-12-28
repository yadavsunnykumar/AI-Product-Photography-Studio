import { useQuery } from '@tanstack/react-query'
import { projectService } from './project-service'

export const projectKey = (id: string) => ['project', id] as const

export function useProject(id: string) {
  return useQuery({ queryKey: projectKey(id), queryFn: () => projectService.get(id) })
}
