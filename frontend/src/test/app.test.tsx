import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { useAuthStore } from '@/features/auth/auth-store'
import { calls, emptySummary, fail, handlers, ok, renderAt, setupApi } from './api'

setupApi()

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

  it('creates a project and opens its upload page', async () => {
    const project = {
      id: 'p1',
      name: 'Silk sarees',
      category: 'clothing',
      description: null,
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-01-01T00:00:00Z',
    }
    handlers['POST /projects'] = () => ok(project)
    handlers['GET /projects/p1'] = () => ok({ ...project, uploaded_images: [] })
    renderAt('/')
    await userEvent.click(await screen.findByRole('button', { name: 'New project' }))
    await userEvent.type(screen.getByLabelText('Project name'), 'Silk sarees')
    await userEvent.click(screen.getByRole('button', { name: 'Create project' }))
    expect(await screen.findByRole('heading', { name: 'Silk sarees' })).toBeInTheDocument()
    expect(calls.find((c) => c.route === 'POST /projects')?.body).toEqual({
      name: 'Silk sarees',
      category: 'clothing',
      description: null,
    })
  })
})
