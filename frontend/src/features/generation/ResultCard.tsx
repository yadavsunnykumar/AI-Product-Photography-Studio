import { useMutation } from '@tanstack/react-query'
import { LoaderCircle, Trash2, TriangleAlert } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { ConfirmDialog } from '@/components/ui/confirm'
import { Skeleton } from '@/components/ui/states'
import { errorMessage } from '@/lib/api-client'
import { useImageUrl } from '@/lib/use-image-url'
import { CompareDialog } from './CompareDialog'
import { generationService } from './generation-service'
import { STYLES, type Generation } from './types'
import { useRefreshResults } from './use-generations'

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
    <CompareDialog generation={generation} url={url} title={alt}>
      <button type="button" className="size-full cursor-zoom-in" aria-label={`Compare ${alt}`}>
        <img src={url} alt={alt} className="size-full object-contain" />
      </button>
    </CompareDialog>
  )
}

export function ResultCard({
  generation,
  projectName,
}: {
  generation: Generation
  projectName?: string
}) {
  const refresh = useRefreshResults(generation.project_id)
  const retry = useMutation({
    mutationFn: () => generationService.retry(generation.id),
    onSettled: refresh,
  })
  const remove = useMutation({
    mutationFn: () => generationService.remove(generation.id),
    onSettled: refresh,
  })
  const finished = generation.status === 'completed' || generation.status === 'failed'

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
      <div className="flex items-start justify-between gap-2 p-3">
        <div className="min-w-0">
          {projectName && (
            <Link
              to={`/projects/${generation.project_id}`}
              className="block truncate text-sm font-medium hover:underline"
            >
              {projectName}
            </Link>
          )}
      <p className="text-sm">
        {styleLabel(generation)}
        <span className="text-muted-foreground"> · {generation.settings.aspect_ratio}</span>
        {generation.status === 'completed' && (
          <span className="text-muted-foreground">
            {generation.approved_at ? ' · Approved' : ' · Click to compare and approve'}
          </span>
        )}
      </p>
          {remove.isError && (
            <p role="alert" className="text-xs text-destructive">
              {errorMessage(remove.error)}
            </p>
          )}
        </div>
        {finished && (
          <ConfirmDialog
            title="Delete this image?"
            description="The generated image is permanently removed. Your original photo stays."
            action="Delete image"
            onConfirm={() => remove.mutate()}
          >
            <Button
              variant="ghost"
              size="sm"
              disabled={remove.isPending}
              aria-label={`Delete ${styleLabel(generation)} image`}
            >
              <Trash2 aria-hidden />
            </Button>
          </ConfirmDialog>
        )}
      </div>
    </Card>
  )
}
