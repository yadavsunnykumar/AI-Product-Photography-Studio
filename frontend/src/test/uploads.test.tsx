import { fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { useAuthStore } from '@/features/auth/auth-store'
import { calls, fail, handlers, ok, renderAt, setupApi } from './api'

setupApi()

const stored = {
  id: 'i1',
  project_id: 'p1',
  original_filename: 'old.jpg',
  file_type: 'image/jpeg',
  file_size: 2048,
  image_width: 800,
  image_height: 1200,
  created_at: '2026-01-01T00:00:00Z',
}
let images: (typeof stored)[] = []

const photo = (name: string, size = 10) =>
  new File([new Uint8Array(size)], name, { type: 'image/jpeg' })
const drop = (...files: File[]) =>
  fireEvent.drop(screen.getByTestId('dropzone'), { dataTransfer: { files } })
const routesCalled = () => calls.map((c) => c.route)

describe('upload page', () => {
  beforeEach(async () => {
    images = []
    useAuthStore.getState().signIn('tok')
    handlers['GET /generation/project/p1'] = () => ok([])
    handlers['GET /projects/p1'] = () =>
      ok({
        id: 'p1',
        name: 'Silk sarees',
        category: 'clothing',
        description: null,
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-01T00:00:00Z',
        uploaded_images: images,
      })
    handlers['GET /uploads/i1/content'] = () => [200, new Blob(['x'])]
    handlers['POST /uploads'] = () => {
      images = [{ ...stored, id: 'i2', original_filename: 'new.jpg' }, ...images]
      return ok(images[0])
    }
    handlers['GET /uploads/i2/content'] = () => [200, new Blob(['x'])]
    handlers['DELETE /uploads/i1'] = () => {
      images = images.filter((i) => i.id !== 'i1')
      return ok(null)
    }
    renderAt('/projects/p1')
    await screen.findByRole('heading', { name: 'Silk sarees' })
  })

  it('rejects unsupported and oversized files without calling the API', () => {
    drop(photo('notes.pdf'), photo('huge.jpg', 10 * 1024 * 1024 + 1))
    expect(screen.getByRole('alert')).toHaveTextContent('notes.pdf: Only JPG, PNG and WEBP')
    expect(screen.getByRole('alert')).toHaveTextContent('huge.jpg: Must be 10 MB or smaller')
    expect(screen.queryByRole('button', { name: /^Upload/ })).not.toBeInTheDocument()
    expect(routesCalled()).not.toContain('POST /uploads')
  })

  it('previews dropped files and lets one be removed', async () => {
    drop(photo('a.jpg'), photo('b.png'))
    expect(screen.getByAltText('Preview of a.jpg')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Remove a.jpg' }))
    expect(screen.queryByAltText('Preview of a.jpg')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Upload 1 photo' })).toBeInTheDocument()
  })

  it('uploads as multipart and shows the stored image', async () => {
    drop(photo('new.jpg'))
    await userEvent.click(screen.getByRole('button', { name: 'Upload 1 photo' }))
    expect(await screen.findByText('Original photos (1)')).toBeInTheDocument()
    const body = calls.find((c) => c.route === 'POST /uploads')?.body as FormData
    expect(body.get('project_id')).toBe('p1')
    expect((body.get('file') as File).name).toBe('new.jpg')
    expect(screen.queryByAltText('Preview of new.jpg')).not.toBeInTheDocument()
  })

  it('keeps a failed file in the queue with the server message', async () => {
    handlers['POST /uploads'] = () => fail(422, 'The file is damaged')
    drop(photo('bad.jpg'))
    await userEvent.click(screen.getByRole('button', { name: 'Upload 1 photo' }))
    expect(await screen.findByText('The file is damaged')).toBeInTheDocument()
    expect(screen.getByAltText('Preview of bad.jpg')).toBeInTheDocument()
  })
})

describe('stored images', () => {
  beforeEach(async () => {
    images = [stored]
    useAuthStore.getState().signIn('tok')
    handlers['GET /generation/project/p1'] = () => ok([])
    handlers['GET /projects/p1'] = () =>
      ok({ id: 'p1', name: 'P', category: 'clothing', description: null, uploaded_images: images })
    handlers['GET /uploads/i1/content'] = () => [200, new Blob(['x'])]
    handlers['DELETE /uploads/i1'] = () => {
      images = images.filter((i) => i.id !== 'i1')
      return ok(null)
    }
    renderAt('/projects/p1')
    await screen.findByAltText('old.jpg')
  })

  it('deletes only after confirmation', async () => {
    await userEvent.click(screen.getByRole('button', { name: 'Delete old.jpg' }))
    expect(routesCalled()).not.toContain('DELETE /uploads/i1')
    await userEvent.click(screen.getByRole('button', { name: 'Delete photo' }))
    expect(await screen.findByText('No photos yet')).toBeInTheDocument()
  })

  it('replaces by uploading before deleting', async () => {
    handlers['POST /uploads'] = () => ok(stored)
    await userEvent.upload(screen.getByLabelText('Replacement for old.jpg'), photo('new.jpg'))
    await waitFor(() => expect(routesCalled()).toContain('DELETE /uploads/i1'))
    expect(routesCalled().indexOf('POST /uploads')).toBeLessThan(
      routesCalled().indexOf('DELETE /uploads/i1'),
    )
  })

  it('keeps the old image when the replacement fails', async () => {
    handlers['POST /uploads'] = () => fail(422, 'The file is damaged')
    await userEvent.upload(screen.getByLabelText('Replacement for old.jpg'), photo('new.jpg'))
    expect(await screen.findByRole('alert')).toHaveTextContent('The file is damaged')
    expect(routesCalled()).not.toContain('DELETE /uploads/i1')
  })
})
