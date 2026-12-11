import { useState } from 'react'
import { Link, NavLink, Navigate, Route, Routes } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Activity, FileText, HardDrive, LayoutDashboard, LogOut, Menu, RefreshCw, Shield, Users, X } from 'lucide-react'
import { api } from '../../lib/api'
import { useAuth } from '../auth/AuthContext'

type ActivityDay = {
  date: string
  new_users: number
  uploads: number
  sign_ins: number
}

type PlatformOverview = {
  users: number
  active_users: number
  documents: number
  storage_used_bytes: number
  new_users_7d: number
  uploads_7d: number
  sign_ins_7d: number
  activity: ActivityDay[]
}

export default function AdminDashboard() {
  const { user, logout } = useAuth()
  const [mobileOpen, setMobileOpen] = useState(false)

  return (
    <div className="platform-shell">
      {mobileOpen && <button className="platform-backdrop" aria-label="Close admin navigation" onClick={() => setMobileOpen(false)} />}
      <aside className={`platform-sidebar${mobileOpen ? ' open' : ''}`}>
        <div className="platform-brand">
          <Link className="platform-brand-home" to="/admin/overview" onClick={() => setMobileOpen(false)}>
            <span className="platform-brand-mark">D</span><span><strong>DocuSphere</strong><small>ADMIN</small></span>
          </Link>
          <button type="button" className="platform-close" aria-label="Close menu" onClick={() => setMobileOpen(false)}><X size={18} /></button>
        </div>
        <div className="platform-mode"><Shield size={15} /><span>Administrator dashboard</span></div>
        <nav className="platform-nav" aria-label="Admin dashboard">
          <p>OVERVIEW</p>
          <NavLink to="/admin/overview" onClick={() => setMobileOpen(false)} className={({ isActive }) => `platform-nav-link${isActive ? ' active' : ''}`}>
            <LayoutDashboard size={17} /><span>Dashboard</span>
          </NavLink>
        </nav>
        <div className="platform-sidebar-foot">
          <div className="platform-user"><span>{(user?.first_name?.[0] ?? 'A').toUpperCase()}</span><strong>{user?.first_name || user?.username}<small>Administrator</small></strong></div>
          <button aria-label="Sign out" onClick={() => void logout()}><LogOut size={17} /></button>
        </div>
      </aside>
      <section className="platform-main">
        <header className="platform-topbar">
          <button className="platform-menu" aria-label="Open admin navigation" onClick={() => setMobileOpen(true)}><Menu size={20} /></button>
          <div className="platform-breadcrumb"><span>DocuSphere</span><strong>Admin</strong></div>
          <span className="platform-secure"><span />Admin access</span>
        </header>
        <main className="platform-content">
          <Routes>
            <Route index element={<Navigate to="overview" replace />} />
            <Route path="overview" element={<AdminOverview />} />
            <Route path="*" element={<Navigate to="overview" replace />} />
          </Routes>
        </main>
      </section>
    </div>
  )
}

function AdminOverview() {
  const stats = useQuery({
    queryKey: ['platform-overview'],
    queryFn: async () => (await api.get<PlatformOverview>('/analytics/platform/')).data,
  })
  const activity = stats.data?.activity ?? []
  const maxActivity = Math.max(
    1,
    ...activity.flatMap((day) => [day.new_users, day.uploads, day.sign_ins]),
  )
  const metricsUnavailable = stats.isLoading || stats.isError

  return (
    <div className="platform-page">
      <header className="platform-page-heading">
        <div><p>ADMIN OVERVIEW</p><h1>Platform dashboard</h1><span>Live user, document and workspace activity insights.</span></div>
        <div className="platform-dashboard-actions">
          {stats.dataUpdatedAt > 0 && <small>Updated {new Date(stats.dataUpdatedAt).toLocaleTimeString()}</small>}
          <button type="button" className="platform-refresh" onClick={() => void stats.refetch()} disabled={stats.isFetching}>
            <RefreshCw size={15} className={stats.isFetching ? 'platform-refreshing' : ''} />
            {stats.isFetching ? 'Refreshing…' : 'Refresh'}
          </button>
        </div>
      </header>
      {stats.isError && <div className="platform-error" role="alert">Dashboard insights could not be loaded.<button onClick={() => void stats.refetch()}>Retry</button></div>}
      <div className="platform-metrics">
        <article className="platform-metric"><span><Users size={19} /></span><small>Total users</small><strong>{metricsUnavailable ? '—' : stats.data?.users}</strong><p>{metricsUnavailable ? 'Registration activity unavailable' : `${stats.data?.new_users_7d ?? 0} joined in the last 7 days`}</p></article>
        <article className="platform-metric"><span><Shield size={19} /></span><small>Active users</small><strong>{metricsUnavailable ? '—' : stats.data?.active_users}</strong><p>Accounts currently enabled</p></article>
        <article className="platform-metric"><span><FileText size={19} /></span><small>Workspace documents</small><strong>{metricsUnavailable ? '—' : stats.data?.documents}</strong><p>{metricsUnavailable ? 'Upload activity unavailable' : `${stats.data?.uploads_7d ?? 0} uploaded in the last 7 days`}</p></article>
        <article className="platform-metric"><span><HardDrive size={19} /></span><small>Storage used</small><strong>{metricsUnavailable ? '—' : formatBytes(stats.data?.storage_used_bytes ?? 0)}</strong><p>Across all workspace documents</p></article>
      </div>
      <section className="platform-activity-card" aria-labelledby="platform-activity-title">
        <header className="platform-activity-heading">
          <div><p><Activity size={14} /> ACTIVITY</p><h2 id="platform-activity-title">Last 7 days</h2></div>
          <div className="platform-activity-totals">
            <span><strong>{stats.data?.sign_ins_7d ?? '—'}</strong>sign-ins</span>
            <span><strong>{stats.data?.new_users_7d ?? '—'}</strong>new users</span>
            <span><strong>{stats.data?.uploads_7d ?? '—'}</strong>uploads</span>
          </div>
        </header>
        {stats.isLoading ? <p className="platform-chart-message">Loading activity…</p> : stats.isError ? (
          <p className="platform-chart-message">Activity is unavailable until the dashboard data can be loaded.</p>
        ) : (
          <div className="platform-activity-chart" role="img" aria-label="Daily new users, document uploads and sign-ins for the last seven days">
            {activity.map((day) => (
              <div className="platform-chart-day" key={day.date} title={`${formatDay(day.date)}: ${day.new_users} new users, ${day.uploads} uploads, ${day.sign_ins} sign-ins`}>
                <div className="platform-chart-bars">
                  <span className="platform-chart-bar users" style={{ height: barHeight(day.new_users, maxActivity) }} />
                  <span className="platform-chart-bar uploads" style={{ height: barHeight(day.uploads, maxActivity) }} />
                  <span className="platform-chart-bar sign-ins" style={{ height: barHeight(day.sign_ins, maxActivity) }} />
                </div>
                <small>{formatDay(day.date)}</small>
              </div>
            ))}
          </div>
        )}
        <footer className="platform-chart-legend">
          <span><i className="users" />New users</span>
          <span><i className="uploads" />Document uploads</span>
          <span><i className="sign-ins" />Sign-ins</span>
        </footer>
      </section>
    </div>
  )
}

function barHeight(value: number, maximum: number) {
  return value ? `${Math.max(8, (value / maximum) * 100)}%` : '2px'
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(1)} KB`
  if (bytes < 1024 ** 3) return `${(bytes / 1024 ** 2).toFixed(1)} MB`
  return `${(bytes / 1024 ** 3).toFixed(2)} GB`
}

function formatDay(value: string) {
  return new Date(`${value}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short' })
}
