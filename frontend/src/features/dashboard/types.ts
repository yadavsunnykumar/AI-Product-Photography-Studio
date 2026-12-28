import type { Project } from '@/features/projects/types'

export type GenerationStatus = 'pending' | 'processing' | 'completed' | 'failed'

export interface RecentGeneration {
  id: string
  project_id: string
  project_name: string
  generation_style: string
  status: GenerationStatus
  created_at: string
}

export interface DashboardSummary {
  totals: { projects: number; uploaded_images: number; generated_images: number }
  recent_projects: Project[]
  recent_generations: RecentGeneration[]
}
