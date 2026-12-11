import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import './App.css'
import { AuthProvider, useAuth } from './features/auth/AuthContext'
import { getDashboardPath } from './features/auth/dashboardRoute'
import { LoginPage } from './features/auth/LoginPage'
import { RegisterPage } from './features/auth/RegisterPage'

const UserDashboard = lazy(() => import('./features/dashboard/UserDashboard'))
const AdminDashboard = lazy(() => import('./features/dashboard/AdminDashboard'))

function Protected({ children }: { children: React.ReactNode }) {
  const { accessToken } = useAuth()
  if (!accessToken) return <Navigate to="/login" replace />
  return children
}

function PlatformProtected({ children }: { children: React.ReactNode }) {
  const { accessToken, user } = useAuth()
  if (!accessToken) return <Navigate to="/login" replace />
  if (!user?.is_superuser && user?.role !== 'super_admin') {
    return <Navigate to="/workspace/overview" replace />
  }
  return children
}

function HomeRedirect() {
  const { accessToken, user } = useAuth()
  if (!accessToken) return <Navigate to="/login" replace />
  return <Navigate to={getDashboardPath(user)} replace />
}

function PublicOnly({ children }: { children: React.ReactNode }) {
  const { accessToken, user } = useAuth()
  if (accessToken) {
    return <Navigate to={getDashboardPath(user)} replace />
  }
  return children
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<HomeRedirect />} />
      <Route path="/login" element={<PublicOnly><LoginPage /></PublicOnly>} />
      <Route path="/register" element={<PublicOnly><RegisterPage /></PublicOnly>} />
      <Route path="/workspace/*" element={<Protected><Suspense fallback={<div className="app-loading">Loading your workspace…</div>}><UserDashboard /></Suspense></Protected>} />
      <Route path="/admin/*" element={<PlatformProtected><Suspense fallback={<div className="app-loading">Loading your admin dashboard…</div>}><AdminDashboard /></Suspense></PlatformProtected>} />
      <Route path="/app/*" element={<Navigate to="/workspace/overview" replace />} />
      <Route path="/overview" element={<Navigate to="/workspace/overview" replace />} />
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  )
}
