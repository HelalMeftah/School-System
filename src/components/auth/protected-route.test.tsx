import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router'
import { ProtectedRoute } from './protected-route'
import { useAuthStore } from '../../stores/auth-store'

afterEach(() => {
  useAuthStore.getState().signOut()
  cleanup()
})

function renderProtectedRoute(requiredSection?: string) {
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

  it('renders protected content for a signed-in user', () => {
    useAuthStore.getState().signIn('school_admin', 'admin@madar.edu')
    renderProtectedRoute()
    expect(screen.getByText('Protected content')).toBeTruthy()
  })

  it('redirects users who do not have the required section permission', () => {
    useAuthStore.getState().signIn('student', 'student@madar.edu')
    renderProtectedRoute('students')
    expect(screen.getByText('Dashboard')).toBeTruthy()
    expect(screen.queryByText('Protected content')).toBeNull()
  })
})
