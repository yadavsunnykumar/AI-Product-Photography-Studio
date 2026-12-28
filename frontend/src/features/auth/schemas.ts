import { z } from 'zod'

// Limits mirror backend/app/schemas/auth.py
export const loginSchema = z.object({
  email: z.email('Enter a valid email'),
  password: z.string().min(1, 'Enter your password').max(128),
})

export const registerSchema = loginSchema.extend({
  full_name: z.string().trim().min(1, 'Enter your name').max(120),
  password: z.string().min(8, 'Use at least 8 characters').max(128),
})

export type LoginValues = z.infer<typeof loginSchema>
export type RegisterValues = z.infer<typeof registerSchema>
