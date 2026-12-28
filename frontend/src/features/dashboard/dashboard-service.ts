import { api, type Envelope } from '@/lib/api-client'
import type { DashboardSummary } from './types'

export const dashboardService = {
  summary: async () =>
    (await api.get<Envelope<DashboardSummary>>('/dashboard/summary')).data.data,
}
