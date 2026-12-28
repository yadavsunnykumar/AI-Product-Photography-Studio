import { z } from 'zod'

export const projectSchema = z.object({
  name: z.string().trim().min(1, 'Name your project').max(120),
  category: z.enum(['clothing', 'jewellery', 'accessories']),
  description: z.string().max(2000),
})

export type ProjectValues = z.infer<typeof projectSchema>
