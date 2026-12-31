import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { useNavigate } from 'react-router-dom'
import { api, registerUnauthorizedHandler } from '../api/client'
import type { MeResponse, User } from '../types/api'
import {
  clearAuthToken,
  getAuthToken,
  setAuthToken,
} from '../utils/authCookie'

interface AuthContextValue {
  token: string | null
  user: User | null
  isLoadingUser: boolean
  sessionNotice: string | null
  setSession: (token: string, user?: User | null) => void
  logout: (notice?: string) => void
  clearSessionNotice: () => void
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate()
  const [token, setToken] = useState<string | null>(() => getAuthToken())
  const [user, setUser] = useState<User | null>(null)
  const [isLoadingUser, setIsLoadingUser] = useState<boolean>(() =>
    Boolean(getAuthToken()),
  )
  const [sessionNotice, setSessionNotice] = useState<string | null>(null)

  const clearSessionNotice = useCallback(() => {
    setSessionNotice(null)
  }, [])

  const logout = useCallback(
    (notice?: string) => {
      clearAuthToken()
      setToken(null)
      setUser(null)
      setIsLoadingUser(false)
      setSessionNotice(notice ?? null)
      navigate('/login', { replace: true })
    },
    [navigate],
  )

  const setSession = useCallback((newToken: string, newUser?: User | null) => {
    setAuthToken(newToken)
    setToken(newToken)
    setSessionNotice(null)
    if (newUser) {
      setUser(newUser)
      setIsLoadingUser(false)
    } else {
      setUser(null)
      setIsLoadingUser(true)
    }
  }, [])

  useEffect(() => {
    registerUnauthorizedHandler((message) => {
      logout(message || 'Your session has expired. Please sign in again.')
    })

    return () => {
      registerUnauthorizedHandler(null)
    }
  }, [logout])

  useEffect(() => {
    if (!token || user) {
      return
    }

    let isCancelled = false

    api
      .get<MeResponse>('/auth/me')
      .then(({ data }) => {
        if (!isCancelled && data?.user) {
          setUser(data.user)
        }
      })
      .catch(() => {
        // 401 errors are handled globally by the axios response interceptor.
      })
      .finally(() => {
        if (!isCancelled) {
          setIsLoadingUser(false)
        }
      })

    return () => {
      isCancelled = true
    }
  }, [token, user])

  const value = useMemo<AuthContextValue>(
    () => ({
      token,
      user,
      isLoadingUser,
      sessionNotice,
      setSession,
      logout,
      clearSessionNotice,
    }),
    [
      token,
      user,
      isLoadingUser,
      sessionNotice,
      setSession,
      logout,
      clearSessionNotice,
    ],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return ctx
}
