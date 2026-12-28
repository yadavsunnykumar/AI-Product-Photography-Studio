import type { UploadedImage } from '@/features/uploads/types'

export const CATEGORIES = [
  { value: 'clothing', label: 'Clothing' },
  { value: 'jewellery', label: 'Jewellery' },
  { value: 'accessories', label: 'Accessories' },
] as const

export type ProductCategory = (typeof CATEGORIES)[number]['value']

export interface Project {
  id: string
  name: string
  category: ProductCategory
  description: string | null
  created_at: string
  updated_at: string
}

export interface ProjectDetail extends Project {
  uploaded_images: UploadedImage[]
}

export interface CreateProjectRequest {
  name: string
  category: ProductCategory
  description: string | null
}

export interface ProjectList {
  items: (Project & { image_count: number; generated_count: number })[]
  total: number
}
