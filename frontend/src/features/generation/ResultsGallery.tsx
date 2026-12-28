import { EmptyState, ErrorState, Skeleton } from '@/components/ui/states'
import { errorMessage } from '@/lib/api-client'
import { ResultCard } from './ResultCard'
import { useGenerations } from './use-generations'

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
