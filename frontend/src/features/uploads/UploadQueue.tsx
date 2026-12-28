import { X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { errorMessage } from '@/lib/api-client'
import { UploadDropzone } from './UploadDropzone'
import { uploadService } from './upload-service'
import { useRefreshUploads } from './use-uploads'
import { fileError, formatBytes } from './validation'

interface Pending {
  id: string
  file: File
  previewUrl: string
  error?: string
  progress?: number
}

export function UploadQueue({ projectId }: { projectId: string }) {
  const [items, setItems] = useState<Pending[]>([])
  const [rejected, setRejected] = useState<string[]>([])
  const [uploading, setUploading] = useState(false)
  const refresh = useRefreshUploads(projectId)

  const latest = useRef(items)
  useEffect(() => {
    latest.current = items
  }, [items])
  useEffect(() => () => latest.current.forEach((i) => URL.revokeObjectURL(i.previewUrl)), [])

  function add(files: File[]) {
    const accepted: Pending[] = []
    const problems: string[] = []
    for (const file of files) {
      const problem = fileError(file)
      if (problem) problems.push(`${file.name}: ${problem}`)
      else accepted.push({ id: crypto.randomUUID(), file, previewUrl: URL.createObjectURL(file) })
    }
    setRejected(problems)
    setItems((current) => [...current, ...accepted])
  }

  const update = (id: string, patch: Partial<Pending>) =>
    setItems((current) => current.map((i) => (i.id === id ? { ...i, ...patch } : i)))

  function remove(item: Pending) {
    URL.revokeObjectURL(item.previewUrl)
    setItems((current) => current.filter((i) => i.id !== item.id))
  }

  async function uploadAll() {
    setUploading(true)
    // One at a time: kinder to phone connections and to the rate limit.
    for (const item of items) {
      update(item.id, { error: undefined, progress: 0 })
      try {
        await uploadService.create(projectId, item.file, (progress) =>
          update(item.id, { progress }),
        )
        await refresh()
        remove(item)
      } catch (error) {
        update(item.id, { error: errorMessage(error), progress: undefined })
      }
    }
    setUploading(false)
  }

  return (
    <div className="space-y-4">
      <UploadDropzone onFiles={add} />
      {rejected.length > 0 && (
        <ul role="alert" className="space-y-1 text-sm text-destructive">
          {rejected.map((message, index) => (
            <li key={index}>{message}</li>
          ))}
        </ul>
      )}
      {items.length > 0 && (
        <Card>
          <CardContent className="space-y-4 pt-6">
            <ul aria-label="Ready to upload" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {items.map((item) => (
                <li key={item.id} className="space-y-2">
                  <div className="relative">
                    <img
                      src={item.previewUrl}
                      alt={`Preview of ${item.file.name}`}
                      className="aspect-square w-full rounded-lg bg-muted object-contain"
                    />
                    <Button
                      variant="outline"
                      size="sm"
                      className="absolute top-2 right-2"
                      aria-label={`Remove ${item.file.name}`}
                      disabled={uploading}
                      onClick={() => remove(item)}
                    >
                      <X aria-hidden />
                    </Button>
                  </div>
                  <p className="truncate text-sm">{item.file.name}</p>
                  <p className="text-xs text-muted-foreground">{formatBytes(item.file.size)}</p>
                  {item.progress !== undefined && (
                    <progress className="w-full accent-primary" max={100} value={item.progress} />
                  )}
                  {item.error && <p className="text-xs text-destructive">{item.error}</p>}
                </li>
              ))}
            </ul>
            <Button onClick={() => void uploadAll()} disabled={uploading}>
              {uploading
                ? 'Uploading…'
                : `Upload ${items.length} ${items.length === 1 ? 'photo' : 'photos'}`}
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
