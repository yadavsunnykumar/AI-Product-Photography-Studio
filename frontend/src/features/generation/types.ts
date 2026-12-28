import type { ProductCategory } from '@/features/projects/types'

// Mirrors backend/app/ai/options.py
export const STYLES = [
  { value: 'studio', label: 'Professional studio' },
  { value: 'white_background', label: 'White background (e-commerce)' },
  { value: 'luxury', label: 'Luxury' },
  { value: 'lifestyle', label: 'Lifestyle' },
  { value: 'editorial', label: 'Fashion editorial' },
  { value: 'model', label: 'AI model' },
] as const

export const ASPECT_RATIOS = ['1:1', '4:5', '3:4', '2:3', '16:9', '9:16'] as const

export const PRODUCT_TYPES: Record<ProductCategory, { value: string; label: string }[]> = {
  clothing: [
    { value: 'saree', label: 'Saree' },
    { value: 'kurti', label: 'Kurti' },
    { value: 'shirt', label: 'Shirt' },
    { value: 'dress', label: 'Dress' },
    { value: 't_shirt', label: 'T-shirt' },
    { value: 'traditional_outfit', label: 'Traditional outfit' },
  ],
  jewellery: [
    { value: 'necklace', label: 'Necklace' },
    { value: 'earrings', label: 'Earrings' },
    { value: 'ring', label: 'Ring' },
    { value: 'bracelet', label: 'Bracelet' },
    { value: 'bangles', label: 'Bangles' },
  ],
  accessories: [
    { value: 'bag', label: 'Bag' },
    { value: 'watch', label: 'Watch' },
    { value: 'shoes', label: 'Shoes' },
  ],
}

export type Style = (typeof STYLES)[number]['value']
export type AspectRatio = (typeof ASPECT_RATIOS)[number]
export type GenerationStatus = 'pending' | 'processing' | 'completed' | 'failed'

export interface Generation {
  id: string
  project_id: string
  uploaded_image_id: string
  provider: string
  model: string | null
  generation_style: Style
  settings: Record<string, string>
  status: GenerationStatus
  error_message: string | null
  image_width: number | null
  image_height: number | null
  file_type: string | null
  file_size: number | null
  created_at: string
  updated_at: string
}

export interface CreateGenerationRequest {
  uploaded_image_id: string
  style: Style
  aspect_ratio: AspectRatio
  variations: number
  product_type?: string
  model_gender?: 'female' | 'male'
}
