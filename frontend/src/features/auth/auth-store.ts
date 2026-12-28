import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface AuthState {
  token: string | null
  signIn: (token: string) => void
  signOut: () => void
}

// Only the token is global client state; the user profile is server state (TanStack Query).
export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      token: null,
      signIn: (token) => set({ token }),
      signOut: () => set({ token: null }),
    }),
    { name: 'studio-auth' },
  ),
)
