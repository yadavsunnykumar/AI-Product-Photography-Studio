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

export const STYLE_HINTS: Record<(typeof STYLES)[number]['value'], string> = {
  studio: 'Art-directed studio set',
  white_background: 'Plain white, for marketplaces',
  luxury: 'Marble, silk, palace settings',
  lifestyle: 'Real-life, festive scenes',
  editorial: 'Bold magazine look',
  model: 'Worn or carried by a model',
}

// The value is the wording sent to the model. Empty means "let the style decide".
export const BACKGROUNDS = [
  { value: '', label: 'Creative (changes each time)' },
  { value: 'plain soft beige seamless backdrop', label: 'Plain beige' },
  { value: 'plain charcoal grey seamless backdrop', label: 'Plain charcoal' },
  { value: 'Indian wedding decor with marigold and jasmine, softly blurred', label: 'Wedding' },
  { value: 'Diwali evening with glowing diyas and warm bokeh', label: 'Diwali' },
  { value: 'sandy beach at golden hour, softly blurred', label: 'Beach' },
  { value: 'lush green garden with dappled light', label: 'Garden' },
]
export const CUSTOM_BACKGROUND = 'custom'

export const LIGHTING = [
  { value: '', label: 'Automatic' },
  { value: 'soft diffused daylight', label: 'Soft daylight' },
  { value: 'bright, even studio light', label: 'Bright studio' },
  { value: 'warm golden hour light', label: 'Golden hour' },
  { value: 'dramatic directional light with deep shadows', label: 'Dramatic' },
]

export const POSES = [
  { value: '', label: 'Automatic' },
  { value: 'standing, facing the camera', label: 'Front' },
  { value: 'three-quarter turn', label: 'Three-quarter' },
  { value: 'walking naturally', label: 'Walking' },
  { value: 'seated gracefully', label: 'Seated' },
  { value: 'close-up framing on the product', label: 'Close-up' },
]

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
  approved_at: string | null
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
  model_appearance?: string
  pose?: string
  background?: string
  lighting?: string
}

export interface Page<T> {
  items: T[]
  total: number
}

export type GalleryItem = Generation & { project_name: string }
export type GalleryQuery = Record<string, string>
