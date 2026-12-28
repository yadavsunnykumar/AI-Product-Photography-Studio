import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AxiosError, type AxiosAdapter } from 'axios'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { queryClient } from '@/app/query-client'
import { routes } from '@/app/routes'
import { useAuthStore } from '@/features/auth/auth-store'
import { api } from '@/lib/api-client'

type Handler = (body: unknown) => [status: number, data: unknown]
let handlers: Record<string, Handler> = {}
let calls: { route: string; body: unknown; auth: unknown }[] = []
const realAdapter = api.defaults.adapter

// Replaces only the network layer, so services and interceptors run for real.
const adapter: AxiosAdapter = async (config) => {
  const route = `${config.method?.toUpperCase()} ${config.url}`
  const body = config.data ? JSON.parse(config.data) : undefined
  calls.push({ route, body, auth: config.headers.Authorization })
  const [status, data] = handlers[route]?.(body) ?? [404, {}]
  const response = { data, status, statusText: '', headers: {}, config }
  if (status >= 400) throw new AxiosError('failed', undefined, config, null, response)
  return response
}

const ok = (data: unknown): [number, unknown] => [200, { success: true, data }]
const fail = (status: number, message: string): [number, unknown] => [
  status,
  { success: false, error: { code: 'x', message, details: [] } },
]
const emptySummary = {
  totals: { projects: 0, uploaded_images: 0, generated_images: 0 },
  recent_projects: [],
  recent_generations: [],
}
const me = () => ok({ id: '1', full_name: 'Asha Rao', email: 'a@b.co', created_at: '2026-01-01' })

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
}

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

describe('authentication', () => {
  it('redirects signed-out visitors to login', async () => {
    renderAt('/')
    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument()
  })

  it('validates the registration form before calling the API', async () => {
    renderAt('/register')
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }))
    expect(await screen.findByText('Enter your name')).toBeInTheDocument()
    expect(screen.getByText('Enter a valid email')).toBeInTheDocument()
    expect(screen.getByText('Use at least 8 characters')).toBeInTheDocument()
    expect(calls).toHaveLength(0)
  })

  it('signs in and shows the dashboard', async () => {
    handlers['POST /auth/login'] = () => ok({ access_token: 'tok' })
    renderAt('/login')
    await userEvent.type(screen.getByLabelText('Email'), 'a@b.co')
    await userEvent.type(screen.getByLabelText('Password'), 'correct-horse-9')
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByText('No projects yet')).toBeInTheDocument()
    expect(calls.find((c) => c.route === 'GET /dashboard/summary')?.auth).toBe('Bearer tok')
  })

  it('shows the server message when login fails', async () => {
    handlers['POST /auth/login'] = () => fail(401, 'Incorrect email or password')
    renderAt('/login')
    await userEvent.type(screen.getByLabelText('Email'), 'a@b.co')
    await userEvent.type(screen.getByLabelText('Password'), 'nope')
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Incorrect email or password')
  })

  it('ends the session when the token is rejected', async () => {
    useAuthStore.getState().signIn('expired')
    handlers['GET /auth/me'] = () => fail(401, 'Not authenticated')
    handlers['GET /dashboard/summary'] = () => fail(401, 'Not authenticated')
    renderAt('/')
    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument()
    expect(useAuthStore.getState().token).toBeNull()
  })
})

describe('dashboard', () => {
  beforeEach(() => useAuthStore.getState().signIn('tok'))

  it('shows an error with a working retry', async () => {
    handlers['GET /dashboard/summary'] = () => fail(500, 'Something went wrong')
    renderAt('/')
    expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong')
    handlers['GET /dashboard/summary'] = () => ok(emptySummary)
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('No projects yet')).toBeInTheDocument()
  })

  it('creates a project and refreshes the summary', async () => {
    const project = {
      id: 'p1',
      name: 'Silk sarees',
      category: 'clothing',
      description: null,
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-01-01T00:00:00Z',
    }
    handlers['POST /projects'] = () => {
      handlers['GET /dashboard/summary'] = () =>
        ok({ ...emptySummary, recent_projects: [project] })
      return ok(project)
    }
    renderAt('/')
    await userEvent.click(await screen.findByRole('button', { name: 'New project' }))
    await userEvent.type(screen.getByLabelText('Project name'), 'Silk sarees')
    await userEvent.click(screen.getByRole('button', { name: 'Create project' }))
    expect(await screen.findByText('Silk sarees')).toBeInTheDocument()
    expect(calls.find((c) => c.route === 'POST /projects')?.body).toEqual({
      name: 'Silk sarees',
      category: 'clothing',
      description: null,
    })
  })
})
