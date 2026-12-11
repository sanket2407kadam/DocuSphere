import { Link, NavLink, Navigate, Route, Routes } from 'react-router-dom'
import { ArrowRight, Building2, FileText, HardDrive, LayoutDashboard, LogOut } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { api } from '../../lib/api'
import { useAuth } from '../auth/AuthContext'
import { DocumentsPage } from '../documents/DocumentsPage'

type Workspace = {
  organization: string | null
  users: number
  departments: number
  documents: number
  storage_used_bytes: number
  storage_quota_bytes: number
}

function UserDashboard() {
  const { user, logout } = useAuth()
  return (
    <div className="member-workspace">
      <aside className="member-sidebar">
        <Link className="dashboard-brand-home" to="/workspace/overview">
          <span className="dashboard-mark">D</span>
          <span><strong>DocuSphere</strong><small>USER WORKSPACE</small></span>
        </Link>
        <div className="member-workspace-name">
          <span className="workspace-icon"><Building2 size={16} /></span>
          <span><small>YOUR WORKSPACE</small><strong>{user?.organization_name ?? 'Workspace'}</strong></span>
        </div>
        <nav className="member-nav" aria-label="User workspace">
          <NavLink to="/workspace/overview" className={({ isActive }) => `member-nav-link${isActive ? ' active' : ''}`}>
            <LayoutDashboard size={17} />My dashboard
          </NavLink>
          <NavLink to="/workspace/documents" className={({ isActive }) => `member-nav-link${isActive ? ' active' : ''}`}>
            <FileText size={17} />Documents
          </NavLink>
        </nav>
        <button className="member-logout" onClick={() => void logout()}><LogOut size={16} />Sign out</button>
      </aside>
      <main className="member-main">
        <header className="member-topbar">
          <span className="secure-indicator"><span />Private workspace</span>
          <span className="topbar-avatar">{(user?.first_name?.[0] ?? user?.username?.[0] ?? 'U').toUpperCase()}</span>
        </header>
        <Routes>
          <Route index element={<Navigate to="overview" replace />} />
          <Route path="overview" element={<UserOverview />} />
          <Route path="documents" element={<DocumentsPage />} />
          <Route path="*" element={<Navigate to="/workspace/overview" replace />} />
        </Routes>
      </main>
    </div>
  )
}

function UserOverview() {
  const { user } = useAuth()
  const workspace = useQuery({
    queryKey: ['workspace-overview'],
    queryFn: async () => (await api.get<Workspace>('/analytics/workspace/')).data,
  })
  const storageUsed = workspace.data?.storage_used_bytes ?? 0
  const storageQuota = workspace.data?.storage_quota_bytes ?? 0
  const storagePercent = storageQuota > 0
    ? Math.min(100, (storageUsed / storageQuota) * 100)
    : 0

  return (
    <div className="member-page">
      <div className="page-heading">
        <div><p className="page-eyebrow">MY WORKSPACE</p><h1>Welcome, {user?.first_name || user?.username}</h1><p className="page-description">Your account and shared workspace.</p></div>
      </div>
      {workspace.isError && <p className="documents-error" role="alert">Workspace and document insights could not be loaded.</p>}
      <section className="member-profile-card">
        <div className="member-profile-heading">
          <span className="member-profile-avatar">{(user?.first_name?.[0] ?? user?.username?.[0] ?? 'U').toUpperCase()}</span>
          <div><p className="page-eyebrow">MY ACCOUNT</p><h2>{[user?.first_name, user?.last_name].filter(Boolean).join(' ') || user?.username}</h2><p>{user?.email}</p></div>
        </div>
        <div className="member-profile-details">
          <div><small>Workspace</small><strong>{workspace.data?.organization ?? user?.organization_name ?? 'Workspace'}</strong></div>
          <div><small>Role</small><strong className="capitalize">{user?.role.replaceAll('_', ' ')}</strong></div>
          <div><small>Department</small><strong>{user?.department_name ?? 'Not assigned'}</strong></div>
          <div><small>Team members</small><strong>{workspace.isLoading ? 'Loading…' : workspace.data?.users ?? 0}</strong></div>
        </div>
      </section>
      <section className="member-document-summary" aria-labelledby="member-documents-title">
        <header className="member-document-summary-heading">
          <div><p className="page-eyebrow">DOCUMENT VAULT</p><h2 id="member-documents-title">Your team’s files, in one place.</h2><p>Browse, search, preview, upload and manage shared documents.</p></div>
          <Link className="member-documents-link" to="/workspace/documents">Open document vault<ArrowRight size={15} /></Link>
        </header>
        <div className="member-document-metrics">
          <article>
            <span><FileText size={18} /></span>
            <div><small>Workspace documents</small><strong>{workspace.isLoading || workspace.isError ? '—' : workspace.data?.documents}</strong></div>
          </article>
          <article>
            <span><HardDrive size={18} /></span>
            <div><small>Storage used</small><strong>{workspace.isLoading || workspace.isError ? '—' : formatBytes(storageUsed)}</strong></div>
          </article>
        </div>
        <div className="member-storage-usage">
          <div><small>Workspace storage</small><strong>{workspace.isLoading || workspace.isError ? '—' : `${storagePercent.toFixed(0)}% used`}</strong></div>
          <div className="member-storage-track" role="progressbar" aria-label="Workspace storage used" aria-valuemin={0} aria-valuemax={100} aria-valuenow={workspace.isLoading || workspace.isError ? 0 : Math.round(storagePercent)}>
            <span style={{ width: `${storagePercent}%` }} />
          </div>
          <p>{workspace.isLoading || workspace.isError ? 'Storage details are unavailable.' : `${formatBytes(storageUsed)} of ${formatBytes(storageQuota)} used`}</p>
        </div>
      </section>
    </div>
  )
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(1)} KB`
  if (bytes < 1024 ** 3) return `${(bytes / 1024 ** 2).toFixed(1)} MB`
  return `${(bytes / 1024 ** 3).toFixed(2)} GB`
}

export default UserDashboard
