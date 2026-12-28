import { FolderOpen, Sparkles, Upload, type LucideIcon } from 'lucide-react'
import { Link } from 'react-router'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/states'
import { STYLES } from '@/features/generation/types'
import { CreateProjectDialog } from '@/features/projects/CreateProjectDialog'
import { CATEGORIES } from '@/features/projects/types'
import { errorMessage } from '@/lib/api-client'
import { formatDate } from '@/lib/utils'
import { useDashboard } from './use-dashboard'

function StatCard({ label, value, icon: Icon }: { label: string; value: number; icon: LucideIcon }) {
  return (
    <Card className="flex items-center justify-between p-6">
      <div>
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="mt-1 text-3xl font-semibold tabular-nums">{value}</p>
      </div>
      <span className="rounded-lg bg-primary/10 p-3 text-primary">
        <Icon className="size-5" aria-hidden />
      </span>
    </Card>
  )
}

export function DashboardPage() {
  const { data, isPending, isError, error, refetch } = useDashboard()

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
          <p className="text-sm text-muted-foreground">Your product photography at a glance.</p>
        </div>
        <CreateProjectDialog />
      </div>

      {isPending ? (
        <div role="status" aria-label="Loading dashboard" className="grid gap-4 sm:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
      ) : isError ? (
        <ErrorState message={errorMessage(error)} onRetry={() => void refetch()} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label="Projects" value={data.totals.projects} icon={FolderOpen} />
            <StatCard label="Uploaded images" value={data.totals.uploaded_images} icon={Upload} />
            <StatCard label="Generated images" value={data.totals.generated_images} icon={Sparkles} />
          </div>
          <div className="grid items-start gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Recent projects</CardTitle>
              </CardHeader>
              <CardContent>
                {data.recent_projects.length === 0 ? (
                  <EmptyState title="No projects yet">
                    Create your first project to get started.
                  </EmptyState>
                ) : (
                  <ul className="divide-y">
                    {data.recent_projects.map((p) => (
                      <li key={p.id}>
                        <Link
                          to={`/projects/${p.id}`}
                          className="flex items-center justify-between gap-3 rounded-lg py-3 hover:bg-muted"
                        >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">{p.name}</p>
                          <p className="text-xs text-muted-foreground">
                            {CATEGORIES.find((c) => c.value === p.category)?.label}
                          </p>
                        </div>
                        <time className="shrink-0 text-xs text-muted-foreground">
                          {formatDate(p.created_at)}
                        </time>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Recent generations</CardTitle>
              </CardHeader>
              <CardContent>
                {data.recent_generations.length === 0 ? (
                  <EmptyState title="No generations yet">
                    Open a project to generate your first image.
                  </EmptyState>
                ) : (
                  <ul className="divide-y">
                    {data.recent_generations.map((g) => (
                      <li key={g.id} className="flex items-center justify-between gap-3 py-3">
                        <div className="min-w-0">
                          <Link
                            to={`/projects/${g.project_id}`}
                            className="block truncate text-sm font-medium hover:underline"
                          >
                            {g.project_name}
                          </Link>
                          <p className="text-xs text-muted-foreground">
                            {STYLES.find((s) => s.value === g.generation_style)?.label ??
                              g.generation_style}
                          </p>
                        </div>
                        <span className="rounded-full bg-muted px-2 py-0.5 text-xs capitalize">
                          {g.status}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  )
}
