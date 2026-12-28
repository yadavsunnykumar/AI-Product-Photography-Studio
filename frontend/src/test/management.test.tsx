import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { useAuthStore } from '@/features/auth/auth-store'
import { calls, handlers, ok, renderAt, setupApi } from './api'

setupApi()

const project = {
  id: 'p1',
  name: 'Gold set',
  category: 'jewellery',
  description: null,
  created_at: '2026-01-01T00:00:00Z',
  image_count: 2,
  generated_count: 1,
}
const failed = {
  id: 'g1',
  project_id: 'p1',
  project_name: 'Gold set',
  generation_style: 'luxury',
  settings: { aspect_ratio: '4:5' },
  status: 'failed',
  error_message: 'No remaining credit.',
}

beforeEach(() => useAuthStore.getState().signIn('tok'))

describe('project management', () => {
  it('asks before deleting a project', async () => {
    let items = [project]
    handlers['GET /projects?search=&limit=20&offset=0'] = () => ok({ items, total: items.length })
    handlers['DELETE /projects/p1'] = () => {
      items = []
      return [204, '']
    }
    renderAt('/projects')
    await userEvent.click(await screen.findByRole('button', { name: 'Delete project Gold set' }))
    expect(calls.some((c) => c.route === 'DELETE /projects/p1')).toBe(false)
    const dialog = screen.getByRole('alertdialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete project' }))
    expect(await screen.findByText('No projects found')).toBeInTheDocument()
  })

  it('filters the gallery and deletes an image', async () => {
    let items = [failed]
    const page = () => ok({ items, total: items.length })
    handlers['GET /gallery?show=all&limit=24&offset=0'] = page
    handlers['GET /gallery?show=failed&limit=24&offset=0'] = page
    handlers['DELETE /generation/g1'] = () => {
      items = []
      return [204, '']
    }
    renderAt('/gallery')
    await screen.findByText('No remaining credit.')
    await userEvent.selectOptions(screen.getByLabelText('Show'), 'failed')
    await waitFor(() =>
      expect(calls.some((c) => c.route.includes('show=failed'))).toBe(true),
    )
    await userEvent.click(await screen.findByRole('button', { name: 'Delete Luxury image' }))
    await userEvent.click(screen.getByRole('button', { name: 'Delete image' }))
    expect(await screen.findByText('Nothing here')).toBeInTheDocument()
  })
})
