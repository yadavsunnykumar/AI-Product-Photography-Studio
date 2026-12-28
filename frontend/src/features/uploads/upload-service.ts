import { api, type Envelope } from '@/lib/api-client'
import type { UploadedImage } from './types'

export const uploadService = {
  create: async (projectId: string, file: File, onProgress?: (percent: number) => void) => {
    const form = new FormData()
    form.append('project_id', projectId)
    form.append('file', file)
    const response = await api.post<Envelope<UploadedImage>>('/uploads', form, {
      timeout: 120_000, // phone photos on slow connections
      onUploadProgress: (e) => e.total && onProgress?.(Math.round((e.loaded / e.total) * 100)),
    })
    return response.data.data
  },
  content: async (imageId: string) =>
    (await api.get<Blob>(`/uploads/${imageId}/content`, { responseType: 'blob', timeout: 60_000 }))
      .data,
  remove: async (imageId: string) => {
    await api.delete(`/uploads/${imageId}`)
  },
}
