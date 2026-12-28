import { api, type Envelope } from '@/lib/api-client'
import type {
  CreateGenerationRequest,
  GalleryItem,
  GalleryQuery,
  Generation,
  Page,
} from './types'

export const generationService = {
  create: async (body: CreateGenerationRequest) =>
    (await api.post<Envelope<Generation[]>>('/generation', body)).data.data,
  listForProject: async (projectId: string) =>
    (await api.get<Envelope<Generation[]>>(`/generation/project/${encodeURIComponent(projectId)}`))
      .data.data,
  retry: async (id: string) =>
    (await api.post<Envelope<Generation>>(`/generation/${id}/retry`)).data.data,
  setApproval: async (id: string, approved: boolean) =>
    (
      await api.request<Envelope<Generation>>({
        method: approved ? 'post' : 'delete',
        url: `/generation/${id}/approval`,
      })
    ).data.data,
  download: async (id: string, format: 'png' | 'jpg') =>
    (
      await api.get<Blob>(`/generation/${id}/download?format=${format}`, {
        responseType: 'blob',
        timeout: 60_000,
      })
    ).data,
  remove: async (id: string) => {
    await api.delete(`/generation/${id}`)
  },
  gallery: async (params: GalleryQuery) =>
    (await api.get<Envelope<Page<GalleryItem>>>(`/gallery?${new URLSearchParams(params)}`)).data
      .data,
  content: async (id: string) =>
    (await api.get<Blob>(`/generation/${id}/content`, { responseType: 'blob', timeout: 60_000 }))
      .data,
}
