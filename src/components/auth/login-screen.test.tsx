import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from '../../lib/demo-credentials'
import { LoginScreen } from './login-screen'
import { useAuthStore } from '../../stores/auth-store'

afterEach(() => {
  useAuthStore.getState().signOut()
  cleanup()
})

describe('LoginScreen', () => {
  it('shows the selected role account and signs in with valid demo credentials', () => {
    render(<LoginScreen />)

    fireEvent.click(screen.getByRole('button', { name: /طالب/ }))

    expect(screen.getByLabelText('البريد الإلكتروني')).toHaveValue(DEMO_ACCOUNTS.student.email)
    expect(screen.getByLabelText('كلمة المرور')).toHaveValue(DEMO_PASSWORD)

    fireEvent.click(screen.getByRole('button', { name: /الدخول إلى النظام/ }))

    expect(useAuthStore.getState().user).toMatchObject({
      email: DEMO_ACCOUNTS.student.email,
      role: 'student',
    })
  })

  it('shows a validation message when the password is incorrect', () => {
    render(<LoginScreen />)

    fireEvent.change(screen.getByLabelText('كلمة المرور'), {
      target: { value: 'wrong-password' },
    })
    fireEvent.click(screen.getByRole('button', { name: /الدخول إلى النظام/ }))

    expect(screen.getByRole('alert')).toHaveTextContent('كلمة المرور غير صحيحة')
    expect(useAuthStore.getState().user).toBeNull()
  })
})
