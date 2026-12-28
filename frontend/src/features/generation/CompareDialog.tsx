import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Check, Download, ZoomIn, ZoomOut } from 'lucide-react'
import { Dialog } from 'radix-ui'
import { useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/states'
import { uploadService } from '@/features/uploads/upload-service'
import { errorMessage } from '@/lib/api-client'
import { useImageUrl } from '@/lib/use-image-url'
import { generationService } from './generation-service'
import type { Generation } from './types'
import { generationsKey } from './use-generations'

const CHECKS = [
  'Colours match the original',
  'Patterns, stones and fine details are unchanged',
  'Shape and proportions are correct',
  'Logos and branding are intact, with nothing added',
]

function Pane({ title, url, zoom }: { title: string; url?: string; zoom: number }) {
  return (
    <figure className="min-w-0 space-y-1">
      <figcaption className="text-sm font-medium">{title}</figcaption>
      <div className="h-[38vh] overflow-auto rounded-lg bg-muted sm:h-[50vh]">
        {url ? (
          <img
            src={url}
            alt={title}
            style={{ width: `${zoom * 100}%`, height: `${zoom * 100}%`, maxWidth: 'none' }}
            className="object-contain"
          />
        ) : (
          <Skeleton className="size-full" />
        )}
      </div>
    </figure>
  )
}

function Original({ imageId, zoom }: { imageId: string; zoom: number }) {
  const { url, isError } = useImageUrl(['upload-content', imageId], () =>
    uploadService.content(imageId),
  )
  if (isError) return <p className="text-sm text-destructive">Original unavailable</p>
  return <Pane title="Original photo" url={url} zoom={zoom} />
}

function Approval({ generation }: { generation: Generation }) {
  const queryClient = useQueryClient()
  const [ticked, setTicked] = useState<string[]>([])
  const approve = useMutation({
    mutationFn: (approved: boolean) => generationService.setApproval(generation.id, approved),
    onSuccess: () => setTicked([]),
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: generationsKey(generation.project_id) }),
  })
  const download = useMutation({
    mutationFn: async (format: 'png' | 'jpg') => {
      const url = URL.createObjectURL(await generationService.download(generation.id, format))
      const link = document.createElement('a')
      link.href = url
      link.download = `${generation.generation_style}-${generation.id.slice(0, 8)}.${format}`
      link.click()
      // Revoking at once can cancel the download in some browsers.
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    },
  })
  const failure = approve.error ?? download.error

  return (
    <div className="space-y-3">
      {generation.approved_at ? (
        <div className="flex flex-wrap items-center gap-2">
          <p className="flex items-center gap-1 text-sm font-medium">
            <Check className="size-4 text-primary" aria-hidden /> Approved
          </p>
          <Button disabled={download.isPending} onClick={() => download.mutate('png')}>
            <Download aria-hidden /> PNG
          </Button>
          <Button
            variant="outline"
            disabled={download.isPending}
            onClick={() => download.mutate('jpg')}
          >
            <Download aria-hidden /> JPG
          </Button>
          <Button variant="ghost" disabled={approve.isPending} onClick={() => approve.mutate(false)}>
            Withdraw approval
          </Button>
        </div>
      ) : (
        <fieldset className="space-y-1">
          <legend className="mb-1 text-sm font-medium">Check before you approve</legend>
          {CHECKS.map((check) => (
            <label key={check} className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                className="mt-1"
                checked={ticked.includes(check)}
                onChange={(e) =>
                  setTicked((now) =>
                    e.target.checked ? [...now, check] : now.filter((c) => c !== check),
                  )
                }
              />
              {check}
            </label>
          ))}
          <Button
            className="mt-2"
            disabled={ticked.length < CHECKS.length || approve.isPending}
            onClick={() => approve.mutate(true)}
          >
            Approve for download
          </Button>
        </fieldset>
      )}
      {failure && (
        <p role="alert" className="text-sm text-destructive">
          {errorMessage(failure)}
        </p>
      )}
    </div>
  )
}

export function CompareDialog({
  generation,
  url,
  title,
  children,
}: {
  generation: Generation
  url: string
  title: string
  children: ReactNode
}) {
  const [zoom, setZoom] = useState(1)

  return (
    <Dialog.Root onOpenChange={() => setZoom(1)}>
      <Dialog.Trigger asChild>{children}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/50" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed top-1/2 left-1/2 max-h-[95vh] w-[calc(100%-1rem)] max-w-5xl -translate-x-1/2 -translate-y-1/2 space-y-3 overflow-y-auto rounded-xl border bg-card p-4 shadow-xl"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Dialog.Title className="font-semibold">{title}</Dialog.Title>
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="sm"
                aria-label="Zoom out"
                disabled={zoom === 1}
                onClick={() => setZoom((z) => z - 1)}
              >
                <ZoomOut aria-hidden />
              </Button>
              <span className="w-8 text-center text-sm">{zoom}×</span>
              <Button
                variant="outline"
                size="sm"
                aria-label="Zoom in"
                disabled={zoom === 4}
                onClick={() => setZoom((z) => z + 1)}
              >
                <ZoomIn aria-hidden />
              </Button>
              <Dialog.Close asChild>
                <Button variant="ghost" size="sm">
                  Close
                </Button>
              </Dialog.Close>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Original imageId={generation.uploaded_image_id} zoom={zoom} />
            <Pane title="AI result" url={url} zoom={zoom} />
          </div>
          <Approval generation={generation} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
