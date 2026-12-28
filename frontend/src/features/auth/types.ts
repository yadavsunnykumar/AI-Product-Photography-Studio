export interface User {
  id: string
  full_name: string
  email: string
  created_at: string
}

export interface LoginRequest {
  email: string
  password: string
}

export interface RegisterRequest extends LoginRequest {
  full_name: string
}

export interface TokenResponse {
  access_token: string
  token_type: 'bearer'
  user: User
}
