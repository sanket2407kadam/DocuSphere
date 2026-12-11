import axios, { type InternalAxiosRequestConfig } from 'axios'

const baseURL = import.meta.env.VITE_API_BASE_URL ?? '/api/v1'

export const api = axios.create({
  baseURL,
  headers: {
    'Content-Type': 'application/json',
  },
})

api.interceptors.request.use((config) => {
  const access = localStorage.getItem('docusphere_access')
  if (access) {
    config.headers.Authorization = `Bearer ${access}`
  }
  return config
})

type RetriableRequestConfig = InternalAxiosRequestConfig & { _retry?: boolean }

let refreshInFlight: Promise<string> | null = null

api.interceptors.response.use(
  (response) => response,
  async (error: unknown) => {
    if (!axios.isAxiosError(error) || !error.config || error.response?.status !== 401) {
      return Promise.reject(error)
    }

    const request = error.config as RetriableRequestConfig
    const requestUrl = request.url ?? ''
    const isAuthRequest = ['/auth/login/', '/auth/refresh/'].some(
      (path) => requestUrl.includes(path),
    )
    const refresh = localStorage.getItem('docusphere_refresh')
    if (isAuthRequest || request._retry || !refresh) {
      return Promise.reject(error)
    }

    request._retry = true
    try {
      if (!refreshInFlight) {
        refreshInFlight = axios
          .post<{ access: string; refresh?: string }>(`${baseURL}/auth/refresh/`, { refresh })
          .then(({ data }) => {
            localStorage.setItem('docusphere_access', data.access)
            if (data.refresh) {
              localStorage.setItem('docusphere_refresh', data.refresh)
            }
            return data.access
          })
          .finally(() => {
            refreshInFlight = null
          })
      }

      const access = await refreshInFlight
      request.headers.Authorization = `Bearer ${access}`
      return api(request)
    } catch (refreshError) {
      localStorage.removeItem('docusphere_access')
      localStorage.removeItem('docusphere_refresh')
      localStorage.removeItem('docusphere_user')
      if (window.location.pathname.startsWith('/workspace') || window.location.pathname.startsWith('/admin')) {
        window.location.assign('/login')
      }
      return Promise.reject(refreshError)
    }
  },
)
