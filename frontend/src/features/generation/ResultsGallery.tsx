import { useMutation, useQueryClient } from '@tanstack/react-query'
import { LoaderCircle, TriangleAlert } from 'lucide-react'
import { Dialog } from 'radix-ui'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/states'
import { errorMessage } from '@/lib/api-client'
import { useImageUrl } from '@/lib/use-image-url'
import { generationService } from './generation-service'
import { STYLES, type Generation } from './types'
import { generationsKey, useGenerations } from './use-generations'

const styleLabel = (g: Generation) =>
  STYLES.find((s) => s.value === g.generation_style)?.label ?? g.generation_style

function ResultImage({ generation }: { generation: Generation }) {
  const { url, isError } = useImageUrl(['generation-content', generation.id], () =>
    generationService.content(generation.id),
  )
  const alt = `${styleLabel(generation)} result`

  if (isError)
    return <p className="p-4 text-center text-sm text-destructive">Image unavailable</p>
  if (!url) return <Skeleton className="size-full rounded-none" />
  return (
    <Dialog.Root>
      <Dialog.Trigger className="size-full cursor-zoom-in" aria-label={`Preview ${alt}`}>
        <img src={url} alt={alt} className="size-full object-contain" />
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/50" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed top-1/2 left-1/2 w-[calc(100%-2rem)] max-w-3xl -translate-x-1/2 -translate-y-1/2 rounded-xl border bg-card p-4 shadow-xl"
        >
          <Dialog.Title className="mb-3 text-sm font-medium">{alt}</Dialog.Title>
          <img src={url} alt={alt} className="max-h-[70vh] w-full object-contain" />
          <Dialog.Close asChild>
            <Button variant="outline" className="mt-3">
              Close
            </Button>
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function ResultCard({ generation }: { generation: Generation }) {
  const queryClient = useQueryClient()
  const retry = useMutation({
    mutationFn: () => generationService.retry(generation.id),
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: generationsKey(generation.project_id) }),
  })

  return (
    <Card className="overflow-hidden">
      <div className="flex aspect-square items-center justify-center bg-muted">
        {generation.status === 'completed' ? (
          <ResultImage generation={generation} />
        ) : generation.status === 'failed' ? (
          <div className="space-y-3 p-4 text-center">
            <TriangleAlert className="mx-auto size-6 text-destructive" aria-hidden />
            <p className="text-sm">{generation.error_message}</p>
            <Button
              variant="outline"
              size="sm"
              disabled={retry.isPending}
              onClick={() => retry.mutate()}
            >
              Retry
            </Button>
            {retry.isError && (
              <p role="alert" className="text-xs text-destructive">
                {errorMessage(retry.error)}
              </p>
            )}
          </div>
        ) : (
          <div role="status" className="space-y-2 p-4 text-center text-sm text-muted-foreground">
            <LoaderCircle className="mx-auto size-6 animate-spin text-primary" aria-hidden />
            <p>Generating… this can take a few minutes</p>
          </div>
        )}
      </div>
      <p className="p-3 text-sm">
        {styleLabel(generation)}
        <span className="text-muted-foreground"> · {generation.settings.aspect_ratio}</span>
      </p>
    </Card>
  )
}

export function ResultsGallery({ projectId }: { projectId: string }) {
  const { data, isPending, isError, error, refetch } = useGenerations(projectId)

  return (
    <section aria-labelledby="results" className="space-y-3">
      <h2 id="results" className="font-semibold">
        Generated images
      </h2>
      <p className="text-sm text-muted-foreground">
        AI results can change colours, patterns or details. Compare each one with your original
        before you publish it.
      </p>
      {isPending ? (
        <Skeleton className="h-40" />
      ) : isError ? (
        <ErrorState message={errorMessage(error)} onRetry={() => void refetch()} />
      ) : data.length === 0 ? (
        <EmptyState title="Nothing generated yet">Choose a style and press Generate.</EmptyState>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.map((g) => (
            <ResultCard key={g.id} generation={g} />
          ))}
        </div>
      )}
    </section>
  )
}
