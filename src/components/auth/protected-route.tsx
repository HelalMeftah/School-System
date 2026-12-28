import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router'
import { canAccessSection, useAuthStore } from '../../stores/auth-store'

interface ProtectedRouteProps {
  children: ReactNode
  requiredSection?: string | undefined
}

export function ProtectedRoute({ children, requiredSection }: ProtectedRouteProps) {
  const user = useAuthStore((state) => state.user)
  const location = useLocation()

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />
  }

  if (requiredSection && !canAccessSection(user.role, requiredSection)) {
    return <Navigate to="/" replace state={{ accessDenied: true }} />
  }

  return children
}
