type DashboardIdentity = {
  role?: string
  is_superuser?: boolean
} | null

export function getDashboardPath(user: DashboardIdentity) {
  if (user?.is_superuser || user?.role === 'super_admin') {
    return '/admin/overview'
  }
  return '/workspace/overview'
}
