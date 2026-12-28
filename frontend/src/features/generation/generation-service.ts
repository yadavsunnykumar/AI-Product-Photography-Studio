import { api, type Envelope } from '@/lib/api-client'
import type { CreateGenerationRequest, Generation } from './types'

export const generationService = {
  create: async (body: CreateGenerationRequest) =>
    (await api.post<Envelope<Generation[]>>('/generation', body)).data.data,
  listForProject: async (projectId: string) =>
    (await api.get<Envelope<Generation[]>>(`/generation/project/${encodeURIComponent(projectId)}`))
      .data.data,
  retry: async (id: string) =>
    (await api.post<Envelope<Generation>>(`/generation/${id}/retry`)).data.data,
  content: async (id: string) =>
    (await api.get<Blob>(`/generation/${id}/content`, { responseType: 'blob', timeout: 60_000 }))
      .data,
}
