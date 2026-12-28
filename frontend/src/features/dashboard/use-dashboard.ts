import { useQuery } from '@tanstack/react-query'
import { dashboardService } from './dashboard-service'

export const dashboardKey = ['dashboard'] as const

export function useDashboard() {
  return useQuery({ queryKey: dashboardKey, queryFn: dashboardService.summary })
}
