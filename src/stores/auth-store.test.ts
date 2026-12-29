import { describe, expect, it } from 'vitest'
import { canAccessSection, isSessionExpired, roleLabels, SESSION_TTL_MS, type UserRole } from './auth-store'

describe('role-based section access', () => {
  it('allows administrators to access every core section', () => {
    const sections = ['dashboard', 'students', 'teachers', 'classes', 'attendance', 'grades']
    const administrators: UserRole[] = ['super_admin', 'school_admin']

    for (const role of administrators) {
      for (const section of sections) {
        expect(canAccessSection(role, section)).toBe(true)
      }
    }
  })

  it('limits teachers to teaching and classroom sections', () => {
    expect(canAccessSection('teacher', 'dashboard')).toBe(true)
    expect(canAccessSection('teacher', 'classes')).toBe(true)
    expect(canAccessSection('teacher', 'attendance')).toBe(true)
    expect(canAccessSection('teacher', 'grades')).toBe(true)
    expect(canAccessSection('teacher', 'students')).toBe(false)
    expect(canAccessSection('teacher', 'teachers')).toBe(false)
  })

  it('limits students and parents to their relevant sections', () => {
    expect(canAccessSection('student', 'grades')).toBe(true)
    expect(canAccessSection('student', 'students')).toBe(false)
    expect(canAccessSection('parent', 'attendance')).toBe(true)
    expect(canAccessSection('parent', 'grades')).toBe(true)
    expect(canAccessSection('parent', 'teachers')).toBe(false)
  })

  it('denies unknown sections for every role', () => {
    const roles: UserRole[] = ['super_admin', 'school_admin', 'teacher', 'student', 'parent']
    for (const role of roles) {
      expect(canAccessSection(role, 'unknown-section')).toBe(false)
    }
  })

  it('provides a readable label for every supported role', () => {
    const roles: UserRole[] = ['super_admin', 'school_admin', 'teacher', 'student', 'parent']
    for (const role of roles) {
      expect(roleLabels[role].length).toBeGreaterThan(0)
    }
  })
})

describe('session expiry', () => {
  it('expires missing or past sessions and keeps future sessions', () => {
    expect(isSessionExpired(null, 1000)).toBe(true)
    expect(isSessionExpired(999, 1000)).toBe(true)
    expect(isSessionExpired(1000 + SESSION_TTL_MS, 1000)).toBe(false)
  })
})
