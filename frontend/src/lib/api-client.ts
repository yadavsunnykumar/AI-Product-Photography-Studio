import axios from 'axios'
import { useAuthStore } from '@/features/auth/auth-store'

export interface Envelope<T> {
  success: true
  data: T
}

export interface ApiError {
  success: false
  error: { code: string; message: string; details: { field: string; message: string }[] }
}

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api/v1',
  // Free hosting sleeps when idle and takes about a minute to wake.
  timeout: 90_000,
})

api.interceptors.request.use((config) => {
  const { token } = useAuthStore.getState()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(undefined, (error) => {
  // A rejected token ends the session; ProtectedRoute then redirects to /login.
  if (error.response?.status === 401 && error.config?.headers?.Authorization) {
    useAuthStore.getState().signOut()
  }
  return Promise.reject(error)
})

export function errorMessage(error: unknown): string {
  if (axios.isAxiosError<ApiError>(error)) {
    const body = error.response?.data?.error
    if (body) {
      const fields = body.details.map((d) => `${d.field}: ${d.message}`).join(', ')
      return fields || body.message
    }
    return 'Cannot reach the server. Check that the backend is running.'
  }
  return 'Something went wrong.'
}
