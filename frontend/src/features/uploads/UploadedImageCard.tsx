import { useMutation, useQueryClient } from '@tanstack/react-query'
import { RefreshCw, Trash2 } from 'lucide-react'
import { AlertDialog, Dialog } from 'radix-ui'
import { useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/states'
import { generationsKey } from '@/features/generation/use-generations'
import { errorMessage } from '@/lib/api-client'
import { useImageUrl } from '@/lib/use-image-url'
import type { UploadedImage } from './types'
import { uploadService } from './upload-service'
import { useRefreshUploads } from './use-uploads'
import { ACCEPT, fileError, formatBytes } from './validation'

const overlay = 'fixed inset-0 bg-black/50'
const panel =
  'fixed top-1/2 left-1/2 w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 rounded-xl border bg-card p-4 shadow-xl'

export function UploadedImageCard({ image }: { image: UploadedImage }) {
  const { url, isError } = useImageUrl(['upload-content', image.id], () =>
    uploadService.content(image.id),
  )
  const refreshUploads = useRefreshUploads(image.project_id)
  const queryClient = useQueryClient()
  // Removing a photo also removes the images generated from it.
  const refresh = () =>
    Promise.all([
      refreshUploads(),
      queryClient.invalidateQueries({ queryKey: generationsKey(image.project_id) }),
    ])
  const input = useRef<HTMLInputElement>(null)
  const name = image.original_filename

  const remove = useMutation({
    mutationFn: () => uploadService.remove(image.id),
    onSettled: refresh,
  })
  // Upload the new file first, so a failure leaves the old one in place.
  const replace = useMutation({
    mutationFn: async (file: File) => {
      const problem = fileError(file)
      if (problem) throw new Error(problem)
      await uploadService.create(image.project_id, file)
      await uploadService.remove(image.id)
    },
    onSettled: refresh,
  })
  const busy = remove.isPending || replace.isPending
  const failure = replace.error ?? remove.error

  return (
    <Card className="overflow-hidden">
      {url ? (
        <Dialog.Root>
          <Dialog.Trigger className="block w-full cursor-zoom-in" aria-label={`Preview ${name}`}>
            <img src={url} alt={name} className="aspect-square w-full bg-muted object-contain" />
          </Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay className={overlay} />
            <Dialog.Content className={`${panel} max-w-3xl`} aria-describedby={undefined}>
              <Dialog.Title className="mb-3 truncate text-sm font-medium">{name}</Dialog.Title>
              <img src={url} alt={name} className="max-h-[70vh] w-full object-contain" />
              <Dialog.Close asChild>
                <Button variant="outline" className="mt-3">
                  Close
                </Button>
              </Dialog.Close>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      ) : isError ? (
        <p className="flex aspect-square items-center justify-center text-sm text-destructive">
          Image unavailable
        </p>
      ) : (
        <Skeleton className="aspect-square w-full rounded-none" />
      )}
      <div className="space-y-2 p-3">
        <p className="truncate text-sm font-medium">{name}</p>
        <p className="text-xs text-muted-foreground">
          {image.image_width} × {image.image_height} · {formatBytes(image.file_size)}
        </p>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={() => input.current?.click()}
          >
            <RefreshCw aria-hidden /> {replace.isPending ? 'Replacing…' : 'Replace'}
          </Button>
          <input
            ref={input}
            type="file"
            accept={ACCEPT}
            hidden
            aria-label={`Replacement for ${name}`}
            onChange={(e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              remove.reset()
              if (file) replace.mutate(file)
            }}
          />
          <AlertDialog.Root>
            <AlertDialog.Trigger asChild>
              <Button variant="ghost" size="sm" disabled={busy} aria-label={`Delete ${name}`}>
                <Trash2 aria-hidden /> Delete
              </Button>
            </AlertDialog.Trigger>
            <AlertDialog.Portal>
              <AlertDialog.Overlay className={overlay} />
              <AlertDialog.Content className={`${panel} max-w-sm p-6`}>
                <AlertDialog.Title className="font-semibold">Delete this photo?</AlertDialog.Title>
                <AlertDialog.Description className="mt-1 text-sm break-words text-muted-foreground">
                  {name} and any images generated from it will be permanently removed.
                </AlertDialog.Description>
                <div className="mt-4 flex justify-end gap-2">
                  <AlertDialog.Cancel asChild>
                    <Button variant="outline">Cancel</Button>
                  </AlertDialog.Cancel>
                  <AlertDialog.Action asChild>
                    <Button
                      onClick={() => {
                        replace.reset()
                        remove.mutate()
                      }}
                    >
                      Delete photo
                    </Button>
                  </AlertDialog.Action>
                </div>
              </AlertDialog.Content>
            </AlertDialog.Portal>
          </AlertDialog.Root>
        </div>
        {failure && (
          <p role="alert" className="text-xs text-destructive">
            {failure.name === 'Error' ? failure.message : errorMessage(failure)}
          </p>
        )}
      </div>
    </Card>
  )
}
