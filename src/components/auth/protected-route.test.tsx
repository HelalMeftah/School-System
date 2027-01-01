import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { ProtectedRoute } from './protected-route'
import { useAuthStore } from '../../stores/auth-store'

afterEach(() => {
  useAuthStore.getState().setUser(null)
  cleanup()
})


function LoginLocation() {
  const location = useLocation()
  const from = (location.state as { from?: { pathname?: string; search?: string; hash?: string } } | null)?.from
  return <p>{`${from?.pathname ?? ''}${from?.search ?? ''}${from?.hash ?? ''}`}</p>
}
\nfunction renderProtectedRoute(requiredSection?: string) {
  return render(
    <MemoryRouter initialEntries={['/private']}>
      <Routes>
        <Route path="/login" element={<p>Login page</p>} />
        <Route path="/" element={<p>Dashboard</p>} />
        <Route
          path="/private"
          element={
            <ProtectedRoute requiredSection={requiredSection}>
              <p>Protected content</p>
            </ProtectedRoute>
          }
        />
      </Routes>
    </MemoryRouter>,
  )
}

describe('ProtectedRoute', () => {
  it('redirects signed-out visitors to the login page', () => {
    renderProtectedRoute()
    expect(screen.getByText('Login page')).toBeTruthy()
    expect(screen.queryByText('Protected content')).toBeNull()
  })


  it('preserves the requested path, query, and hash when redirecting to login', () => {
    render(
      <MemoryRouter initialEntries={['/private?tab=grades#results']}>
        <Routes>
          <Route path="/login" element={<LoginLocation />} />
          <Route path="/private" element={<ProtectedRoute><p>Private page</p></ProtectedRoute>} />
        </Routes>
      </MemoryRouter>,
    )
    expect(screen.getByText('/private?tab=grades#results')).toBeTruthy()
  })

  it('renders protected content for a signed-in user', () => {
    useAuthStore.getState().setUser({id:1,name:'مدير',email:'admin@madar.edu',role:'school_admin',school:'مدرسة'})
    renderProtectedRoute()
    expect(screen.getByText('Protected content')).toBeTruthy()
  })

  it('redirects users who do not have the required section permission', () => {
    useAuthStore.getState().setUser({id:2,name:'طالب',email:'student@madar.edu',role:'student',school:'مدرسة'})
    renderProtectedRoute('students')
    expect(screen.getByText('Dashboard')).toBeTruthy()
    expect(screen.queryByText('Protected content')).toBeNull()
  })
})
