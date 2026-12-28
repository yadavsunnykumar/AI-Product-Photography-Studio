import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Pager } from '@/components/ui/pager'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/states'
import { errorMessage } from '@/lib/api-client'
import { formatDate } from '@/lib/utils'
import { CreateProjectDialog } from './CreateProjectDialog'
import { ProjectActions } from './ProjectActions'
import { projectService } from './project-service'
import { CATEGORIES } from './types'

const SIZE = 20

export function ProjectsPage() {
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(0)
  const { data, isPending, isError, error, refetch } = useQuery({
    queryKey: ['projects', search, page],
    queryFn: () => projectService.list(search, SIZE, page * SIZE),
    placeholderData: keepPreviousData,
  })
  if (data && page > 0 && data.items.length === 0) setPage(page - 1)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-tight">Projects</h1>
        <CreateProjectDialog />
      </div>
      <Input
        type="search"
        aria-label="Search projects"
        placeholder="Search by name"
        className="max-w-sm"
        maxLength={120}
        value={search}
        onChange={(e) => {
          setSearch(e.target.value)
          setPage(0)
        }}
      />
      {isPending ? (
        <Skeleton className="h-40" />
      ) : isError ? (
        <ErrorState message={errorMessage(error)} onRetry={() => void refetch()} />
      ) : data.items.length === 0 ? (
        <EmptyState title="No projects found">Create a project or change the search.</EmptyState>
      ) : (
        <Card>
          <ul className="divide-y">
            {data.items.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 p-4">
                <Link to={`/projects/${p.id}`} className="min-w-0 flex-1 hover:underline">
                  <p className="truncate text-sm font-medium">{p.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {CATEGORIES.find((c) => c.value === p.category)?.label} · {p.image_count}{' '}
                    {p.image_count === 1 ? 'photo' : 'photos'} · {p.generated_count} generated · {formatDate(p.created_at)}
                  </p>
                </Link>
                <ProjectActions project={p} />
              </li>
            ))}
          </ul>
        </Card>
      )}
      <Pager page={page} size={SIZE} total={data?.total ?? 0} onPage={setPage} />
    </div>
  )
}
