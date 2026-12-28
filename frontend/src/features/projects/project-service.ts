import { api, type Envelope } from '@/lib/api-client'
import type { CreateProjectRequest, Project } from './types'

export const projectService = {
  create: async (body: CreateProjectRequest) =>
    (await api.post<Envelope<Project>>('/projects', body)).data.data,
}
