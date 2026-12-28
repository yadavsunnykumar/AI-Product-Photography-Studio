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

export interface CreateProjectRequest {
  name: string
  category: ProductCategory
  description: string | null
}
