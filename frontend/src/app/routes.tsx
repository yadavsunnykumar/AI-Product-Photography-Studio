import { Navigate, type RouteObject } from 'react-router'
import { AuthPage } from '@/features/auth/AuthPage'
import { GalleryPage } from '@/features/generation/GalleryPage'
import { ProjectsPage } from '@/features/projects/ProjectsPage'
import { DashboardPage } from '@/features/dashboard/DashboardPage'
import { ProjectPage } from '@/features/projects/ProjectPage'
import { AppLayout } from './AppLayout'

export const routes: RouteObject[] = [
  { path: '/login', element: <AuthPage key="login" mode="login" /> },
  { path: '/register', element: <AuthPage key="register" mode="register" /> },
  {
    element: <AppLayout />,
    children: [
      { path: '/', element: <DashboardPage /> },
      { path: '/projects', element: <ProjectsPage /> },
      { path: '/gallery', element: <GalleryPage /> },
      { path: '/projects/:projectId', element: <ProjectPage /> },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
]
