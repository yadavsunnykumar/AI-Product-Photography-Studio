import { api, type Envelope } from '@/lib/api-client'
import type { CreateProjectRequest, Project, ProjectDetail } from './types'

export const projectService = {
  get: async (id: string) =>
    (await api.get<Envelope<ProjectDetail>>(`/projects/${encodeURIComponent(id)}`)).data.data,
  create: async (body: CreateProjectRequest) =>
    (await api.post<Envelope<Project>>('/projects', body)).data.data,
}
