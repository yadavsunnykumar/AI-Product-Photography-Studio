import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { useAuthStore } from '@/features/auth/auth-store'
import { calls, fail, handlers, ok, renderAt, setupApi } from './api'

setupApi()

const project = {
  id: 'p1',
  name: 'Gold set',
  category: 'jewellery',
  description: null,
  uploaded_images: [
    {
      id: 'i1',
      project_id: 'p1',
      original_filename: 'necklace.jpg',
      file_type: 'image/jpeg',
      file_size: 10,
      image_width: 1,
      image_height: 1,
    },
  ],
}
const row = (patch: object) => ({
  id: 'g1',
  project_id: 'p1',
  generation_style: 'studio',
  settings: { aspect_ratio: '4:5' },
  status: 'completed',
  error_message: null,
  ...patch,
})
let rows: ReturnType<typeof row>[] = []

async function open() {
  renderAt('/projects/p1')
  await screen.findByRole('heading', { name: 'Gold set' })
}

beforeEach(() => {
  rows = []
  useAuthStore.getState().signIn('tok')
  handlers['GET /projects/p1'] = () => ok(project)
  handlers['GET /uploads/i1/content'] = () => [200, new Blob(['x'])]
  handlers['GET /generation/project/p1'] = () => ok(rows)
  handlers['GET /generation/g1/content'] = () => [200, new Blob(['x'])]
})

describe('generation', () => {
  it('sends the chosen settings and shows progress', async () => {
    handlers['POST /generation'] = () => {
      rows = [row({ status: 'processing' })]
      return ok(rows)
    }
    await open()
    await userEvent.selectOptions(screen.getByLabelText('Product type'), 'necklace')
    await userEvent.click(screen.getByRole('radio', { name: 'AI model' }))
    await userEvent.selectOptions(screen.getByLabelText('Variations'), '2')
    await userEvent.click(screen.getByRole('button', { name: 'Generate' }))
    expect(await screen.findByText(/Generating…/)).toBeInTheDocument()
    expect(calls.find((c) => c.route === 'POST /generation')?.body).toEqual({
      uploaded_image_id: 'i1',
      style: 'model',
      aspect_ratio: '4:5',
      variations: 2,
      product_type: 'necklace',
      model_gender: 'female',
    })
  })

  it('polls until the image is ready', async () => {
    rows = [row({ status: 'pending' })]
    await open()
    await screen.findByText(/Generating…/)
    rows = [row({})]
    expect(
      await screen.findByAltText('Professional studio result', {}, { timeout: 5000 }),
    ).toBeInTheDocument()
  }, 8000)

  it('shows why a generation failed and retries it', async () => {
    rows = [row({ status: 'failed', error_message: 'No remaining credit.' })]
    handlers['POST /generation/g1/retry'] = () => {
      rows = [row({ status: 'pending' })]
      return ok(rows[0])
    }
    await open()
    expect(await screen.findByText('No remaining credit.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByText(/Generating…/)).toBeInTheDocument()
  })

  it('sends a custom background, and drops it for white background', async () => {
    handlers['POST /generation'] = () => ok([])
    await open()
    const sent = () => calls.filter((c) => c.route === 'POST /generation').at(-1)?.body
    await userEvent.selectOptions(screen.getByLabelText('Background'), 'custom')
    await userEvent.type(screen.getByLabelText('Your background'), 'a Jaipur courtyard')
    await userEvent.click(screen.getByRole('button', { name: 'Generate' }))
    await waitFor(() => expect(sent()).toMatchObject({ background: 'a Jaipur courtyard' }))

    await userEvent.click(screen.getByRole('radio', { name: 'White background (e-commerce)' }))
    expect(screen.queryByLabelText('Background')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Generate' }))
    await waitFor(() => expect(sent()).toMatchObject({ style: 'white_background' }))
    expect(sent()).not.toHaveProperty('background')
  })

  it('needs every check before approval, then offers downloads', async () => {
    rows = [row({ uploaded_image_id: 'i1', approved_at: null })]
    handlers['POST /generation/g1/approval'] = () => {
      rows = [row({ uploaded_image_id: 'i1', approved_at: '2026-12-28T00:00:00Z' })]
      return ok(rows[0])
    }
    await open()
    await userEvent.click(
      await screen.findByRole('button', { name: 'Compare Professional studio result' }),
    )
    const approve = screen.getByRole('button', { name: 'Approve for download' })
    expect(screen.queryByRole('button', { name: 'PNG' })).not.toBeInTheDocument()
    for (const box of within(screen.getByRole('dialog')).getAllByRole('checkbox')) {
      expect(approve).toBeDisabled()
      await userEvent.click(box)
    }
    await userEvent.click(approve)
    expect(await screen.findByRole('button', { name: 'PNG' })).toBeInTheDocument()
  })

  it('explains a missing API key', async () => {
    handlers['POST /generation'] = () => fail(503, 'Image generation is not set up')
    await open()
    await userEvent.click(screen.getByRole('button', { name: 'Generate' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('not set up')
  })
})
