import { Navigate, type RouteObject } from 'react-router'
import { AuthPage } from '@/features/auth/AuthPage'
import { DashboardPage } from '@/features/dashboard/DashboardPage'
import { AppLayout } from './AppLayout'

export const routes: RouteObject[] = [
  { path: '/login', element: <AuthPage key="login" mode="login" /> },
  { path: '/register', element: <AuthPage key="register" mode="register" /> },
  { element: <AppLayout />, children: [{ path: '/', element: <DashboardPage /> }] },
  { path: '*', element: <Navigate to="/" replace /> },
]
