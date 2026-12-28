import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Pager } from '@/components/ui/pager'
import { fieldClasses } from '@/components/ui/input'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/states'
import { errorMessage } from '@/lib/api-client'
import { cn } from '@/lib/utils'
import { generationService } from './generation-service'
import { ResultCard } from './ResultCard'
import { STYLES } from './types'
import { galleryKey, POLL_MS } from './use-generations'

const SIZE = 24
const select = cn(fieldClasses, 'h-10 w-auto')

export function GalleryPage() {
  const [show, setShow] = useState('all')
  const [style, setStyle] = useState('')
  const [page, setPage] = useState(0)
  const { data, isPending, isError, error, refetch } = useQuery({
    queryKey: [...galleryKey, show, style, page],
    queryFn: () =>
      generationService.gallery({
        show,
        ...(style && { style }),
        limit: String(SIZE),
        offset: String(page * SIZE),
      }),
    placeholderData: keepPreviousData,
    refetchInterval: ({ state }) =>
      state.data?.items.some((g) => g.status === 'pending' || g.status === 'processing')
        ? POLL_MS
        : false,
  })
  // Deleting the last item on a page would otherwise leave it empty.
  if (data && page > 0 && data.items.length === 0) setPage(page - 1)

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Gallery</h1>
        <p className="text-sm text-muted-foreground">Everything you have generated, newest first.</p>
      </div>
      <div className="flex flex-wrap gap-3">
        <select
          aria-label="Show"
          className={select}
          value={show}
          onChange={(e) => {
            setShow(e.target.value)
            setPage(0)
          }}
        >
          <option value="all">All history</option>
          <option value="completed">Completed</option>
          <option value="approved">Approved</option>
          <option value="failed">Failed</option>
        </select>
        <select
          aria-label="Style"
          className={select}
          value={style}
          onChange={(e) => {
            setStyle(e.target.value)
            setPage(0)
          }}
        >
          <option value="">All styles</option>
          {STYLES.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
      </div>
      {isPending ? (
        <Skeleton className="h-60" />
      ) : isError ? (
        <ErrorState message={errorMessage(error)} onRetry={() => void refetch()} />
      ) : data.items.length === 0 ? (
        <EmptyState title="Nothing here">Generate images from a project, or change filters.</EmptyState>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.items.map((g) => (
            <ResultCard key={g.id} generation={g} projectName={g.project_name} />
          ))}
        </div>
      )}
      <Pager page={page} size={SIZE} total={data?.total ?? 0} onPage={setPage} />
    </div>
  )
}
