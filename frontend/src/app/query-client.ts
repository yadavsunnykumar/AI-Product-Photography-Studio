import { QueryClient } from '@tanstack/react-query'
import { useAuthStore } from '@/features/auth/auth-store'

export const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 30_000 } },
})

// Cached data belongs to one account; drop it whenever the session changes.
useAuthStore.subscribe((state, previous) => {
  if (state.token !== previous.token) queryClient.clear()
})
