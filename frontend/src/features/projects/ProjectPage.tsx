import { ArrowLeft } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/states'
import { GeneratePanel } from '@/features/generation/GeneratePanel'
import { ResultsGallery } from '@/features/generation/ResultsGallery'
import { UploadedImageCard } from '@/features/uploads/UploadedImageCard'
import { UploadQueue } from '@/features/uploads/UploadQueue'
import { errorMessage } from '@/lib/api-client'
import { ProjectActions } from './ProjectActions'
import { CATEGORIES } from './types'
import { useProject } from './use-project'

function ProjectView({ projectId }: { projectId: string }) {
  const { data, isPending, isError, error, refetch } = useProject(projectId)
  const navigate = useNavigate()

  if (isPending)
    return (
      <div role="status" aria-label="Loading project">
        <Skeleton className="h-60" />
      </div>
    )
  if (isError) return <ErrorState message={errorMessage(error)} onRetry={() => void refetch()} />

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight break-words">{data.name}</h1>
        <p className="text-sm text-muted-foreground">
          {CATEGORIES.find((c) => c.value === data.category)?.label}
          {data.description ? ` · ${data.description}` : ''}
        </p>
        </div>
        <ProjectActions project={data} onDeleted={() => void navigate('/projects')} />
      </div>
      <UploadQueue projectId={data.id} />
      <section aria-labelledby="originals" className="space-y-3">
        <h2 id="originals" className="font-semibold">
          Original photos ({data.uploaded_images.length})
        </h2>
        {data.uploaded_images.length === 0 ? (
          <EmptyState title="No photos yet">Uploaded photos appear here.</EmptyState>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data.uploaded_images.map((image) => (
              <UploadedImageCard key={image.id} image={image} />
            ))}
          </div>
        )}
      </section>
      {data.uploaded_images.length > 0 && (
        <>
          <GeneratePanel project={data} />
          <ResultsGallery projectId={data.id} />
        </>
      )}
    </div>
  )
}

export function ProjectPage() {
  const { projectId = '' } = useParams()
  return (
    <div className="space-y-4">
      <Link to="/" className="inline-flex items-center gap-1 text-sm text-muted-foreground">
        <ArrowLeft className="size-4" aria-hidden /> Dashboard
      </Link>
      <ProjectView key={projectId} projectId={projectId} />
    </div>
  )
}
