import { describe, expect, it } from 'vitest'
import { DEMO_ACCOUNTS, DEMO_PASSWORD, validateDemoCredentials } from './demo-credentials'
import type { UserRole } from '../stores/auth-store'

describe('demo credentials', () => {
  const roles: UserRole[] = ['super_admin', 'school_admin', 'teacher', 'student', 'parent']

  it.each(roles)('accepts the configured credentials for %s', (role) => {
    expect(validateDemoCredentials(role, DEMO_ACCOUNTS[role].email, DEMO_PASSWORD)).toBeNull()
  })

  it('normalizes email casing and surrounding whitespace', () => {
    expect(validateDemoCredentials('school_admin', '  ADMIN@MADAR.EDU ', DEMO_PASSWORD)).toBeNull()
  })

  it('rejects an email assigned to another role', () => {
    expect(validateDemoCredentials('teacher', DEMO_ACCOUNTS.student.email, DEMO_PASSWORD)).toContain(DEMO_ACCOUNTS.teacher.email)
  })

  it('rejects an incorrect password', () => {
    expect(validateDemoCredentials('parent', DEMO_ACCOUNTS.parent.email, 'incorrect')).toContain('كلمة المرور')
  })
})
