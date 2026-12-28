import { useEffect, useMemo, useState } from 'react'
import { authService } from '../models/authApi'
import { authStorage } from '../models/authStorage'
import AuthContext from './authContext'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    async function restoreSession() {
      if (!authStorage.getAccess() && !authStorage.getRefresh()) {
        setLoading(false)
        return
      }
      try {
        const current = await authService.currentUser()
        if (active) setUser(current)
      } catch {
        authStorage.clear()
      } finally {
        if (active) setLoading(false)
      }
    }
    restoreSession()
    return () => { active = false }
  }, [])

  const value = useMemo(() => ({
    user,
    loading,
    async login(credentials) {
      await authService.login(credentials)
      const current = await authService.currentUser()
      setUser(current)
      return current
    },
    async googleLogin(idToken) {
      const result = await authService.googleLogin(idToken)
      if (result.registration_required) return result
      const current = await authService.currentUser()
      setUser(current)
      return current
    },
    async completeGoogleRegistration(idToken, registration) {
      await authService.googleLogin(idToken, registration)
      const current = await authService.currentUser()
      setUser(current)
      return current
    },
    async register(payload) {
      return authService.register(payload)
    },
    async logout() {
      try {
        await authService.logout()
      } finally {
        setUser(null)
      }
    },
  }), [user, loading])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
