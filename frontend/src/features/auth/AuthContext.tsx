import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { api } from '../../lib/api'

type User = {
  id: string
  username: string
  email: string
  department_name: string | null
  role: string
  is_superuser: boolean
  organization: string | null
  organization_name: string | null
  first_name: string
  last_name: string
  document_permissions?: string[]
}

type AuthContextValue = {
  user: User | null
  accessToken: string | null
  login: (username: string, password: string) => Promise<User>
  register: (payload: {
    first_name: string
    last_name: string
    username: string
    email: string
    password: string
  }) => Promise<User>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(() => {
    const stored = localStorage.getItem('docusphere_user')
    return stored ? JSON.parse(stored) as User : null
  })
  const [accessToken, setAccessToken] = useState<string | null>(() =>
    localStorage.getItem('docusphere_access'),
  )

  const storeSession = useCallback((data: {
    user: User
    access: string
    refresh: string
  }) => {
    localStorage.setItem('docusphere_access', data.access)
    localStorage.setItem('docusphere_refresh', data.refresh)
    localStorage.setItem('docusphere_user', JSON.stringify(data.user))
    setAccessToken(data.access)
    setUser(data.user)
  }, [])

  const login = useCallback(async (username: string, password: string) => {
    const response = await api.post('/auth/login/', { username, password })
    storeSession(response.data)
    return response.data.user as User
  }, [storeSession])

  const register = useCallback(async (payload: {
    first_name: string
    last_name: string
    username: string
    email: string
    password: string
  }) => {
    const response = await api.post('/auth/register/', payload)
    storeSession(response.data)
    return response.data.user as User
  }, [storeSession])

  const logout = useCallback(async () => {
    const refresh = localStorage.getItem('docusphere_refresh')
    if (refresh) {
      try {
        await api.post('/auth/logout/', { refresh })
      } catch {
        // Local session cleanup remains safe if the server is unavailable.
      }
    }
    localStorage.removeItem('docusphere_access')
    localStorage.removeItem('docusphere_refresh')
    localStorage.removeItem('docusphere_user')
    setAccessToken(null)
    setUser(null)
  }, [])

  const value = useMemo(
    () => ({ user, accessToken, login, register, logout }),
    [user, accessToken, login, register, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider')
  }
  return context
}
