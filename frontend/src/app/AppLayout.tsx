import { useQuery } from '@tanstack/react-query'
import { Camera, FolderOpen, Images, LayoutDashboard, LogOut } from 'lucide-react'
import { Navigate, NavLink, Outlet } from 'react-router'
import { Button } from '@/components/ui/button'
import { authService } from '@/features/auth/auth-service'
import { useAuthStore } from '@/features/auth/auth-store'
import { cn } from '@/lib/utils'

const NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/projects', label: 'Projects', icon: FolderOpen },
  { to: '/gallery', label: 'Gallery', icon: Images },
]

export function AppLayout() {
  const { token, signOut } = useAuthStore()
  const me = useQuery({ queryKey: ['me'], queryFn: authService.me, enabled: Boolean(token) })

  if (!token) return <Navigate to="/login" replace />

  return (
    <div className="min-h-screen md:flex">
      <aside className="flex items-center gap-4 border-b bg-card p-4 md:w-60 md:flex-col md:items-stretch md:border-r md:border-b-0">
        <div className="flex items-center gap-2 font-semibold">
          <Camera className="size-5 text-primary" aria-hidden />
          <span className="hidden lg:inline">Photo Studio</span>
        </div>
        <nav aria-label="Main" className="flex gap-1 md:mt-4 md:flex-col">
          {NAV.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              aria-label={label}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium',
                  isActive ? 'bg-primary/10 text-primary' : 'hover:bg-muted',
                )
              }
            >
              <Icon className="size-4" aria-hidden />
              <span className="hidden sm:inline">{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2 md:mt-auto md:ml-0 md:flex-col md:items-stretch">
          {me.data && (
            <p className="hidden truncate px-3 text-sm text-muted-foreground md:block">
              {me.data.full_name}
            </p>
          )}
          <Button variant="ghost" size="sm" onClick={signOut}>
            <LogOut aria-hidden /> Sign out
          </Button>
        </div>
      </aside>
      <main className="mx-auto w-full max-w-6xl flex-1 p-4 md:p-10">
        <Outlet />
      </main>
    </div>
  )
}
