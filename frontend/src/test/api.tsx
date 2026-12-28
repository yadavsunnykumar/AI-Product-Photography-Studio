import { QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import { AxiosError, type AxiosAdapter } from 'axios'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach } from 'vitest'
import { queryClient } from '@/app/query-client'
import { routes } from '@/app/routes'
import { useAuthStore } from '@/features/auth/auth-store'
import { api } from '@/lib/api-client'

export type Handler = (body: unknown) => [status: number, data: unknown]
export let handlers: Record<string, Handler> = {}
export let calls: { route: string; body: unknown; auth: unknown }[] = []
const realAdapter = api.defaults.adapter

// Replaces only the network layer, so services and interceptors run for real.
const adapter: AxiosAdapter = async (config) => {
  const route = `${config.method?.toUpperCase()} ${config.url}`
  const body = typeof config.data === 'string' ? JSON.parse(config.data) : config.data
  calls.push({ route, body, auth: config.headers.Authorization })
  const [status, data] = handlers[route]?.(body) ?? [404, {}]
  const response = { data, status, statusText: '', headers: {}, config }
  if (status >= 400) throw new AxiosError('failed', undefined, config, null, response)
  return response
}

export const ok = (data: unknown): [number, unknown] => [200, { success: true, data }]
export const fail = (status: number, message: string): [number, unknown] => [
  status,
  { success: false, error: { code: 'x', message, details: [] } },
]
export const emptySummary = {
  totals: { projects: 0, uploaded_images: 0, generated_images: 0 },
  recent_projects: [],
  recent_generations: [],
}
const me = () => ok({ id: '1', full_name: 'Asha Rao', email: 'a@b.co', created_at: '2026-01-01' })

export function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
}

export function setupApi() {
  beforeEach(() => {
  api.defaults.adapter = adapter
  queryClient.setDefaultOptions({ queries: { retry: false } })
  handlers = { 'GET /auth/me': me, 'GET /dashboard/summary': () => ok(emptySummary) }
  calls = []
})

  afterEach(() => {
  api.defaults.adapter = realAdapter
  useAuthStore.getState().signOut()
  queryClient.clear()
})
}
