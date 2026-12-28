import { api, type Envelope } from '@/lib/api-client'
import type { CreateProjectRequest, Project, ProjectDetail, ProjectList } from './types'

export const projectService = {
  list: async (search: string, limit: number, offset: number) => {
    const query = new URLSearchParams({ search, limit: String(limit), offset: String(offset) })
    return (await api.get<Envelope<ProjectList>>(`/projects?${query}`)).data.data
  },
  update: async (id: string, body: { name: string; description: string | null }) =>
    (await api.patch<Envelope<Project>>(`/projects/${id}`, body)).data.data,
  remove: async (id: string) => {
    await api.delete(`/projects/${id}`)
  },
  get: async (id: string) =>
    (await api.get<Envelope<ProjectDetail>>(`/projects/${encodeURIComponent(id)}`)).data.data,
  create: async (body: CreateProjectRequest) =>
    (await api.post<Envelope<Project>>('/projects', body)).data.data,
}
