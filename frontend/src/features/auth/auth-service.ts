import { api, type Envelope } from '@/lib/api-client'
import type { LoginRequest, RegisterRequest, TokenResponse, User } from './types'

export const authService = {
  login: async (body: LoginRequest) =>
    (await api.post<Envelope<TokenResponse>>('/auth/login', body)).data.data,
  register: async (body: RegisterRequest) =>
    (await api.post<Envelope<TokenResponse>>('/auth/register', body)).data.data,
  me: async () => (await api.get<Envelope<User>>('/auth/me')).data.data,
}
