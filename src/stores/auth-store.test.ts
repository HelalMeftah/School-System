import { describe, expect, it } from 'vitest'
import { canAccessSection, isAdminRole, roleLabels, type UserRole } from './auth-store'
describe('role-based section access',()=>{
  it('admins access all sections including users',()=>{for(const r of ['super_admin','school_admin'] as UserRole[])for(const s of ['dashboard','students','teachers','classes','attendance','grades','users'])expect(canAccessSection(r,s)).toBe(true)})
  it('teacher cannot manage users/teachers',()=>{expect(canAccessSection('teacher','attendance')).toBe(true);expect(canAccessSection('teacher','users')).toBe(false);expect(canAccessSection('teacher','teachers')).toBe(false)})
  it('student/parent limited',()=>{expect(canAccessSection('student','grades')).toBe(true);expect(canAccessSection('student','students')).toBe(false);expect(canAccessSection('parent','attendance')).toBe(true);expect(canAccessSection('parent','users')).toBe(false)})
  it('keeps finance access limited to admins, students, and parents',()=>{
    expect(canAccessSection('school_admin','finance')).toBe(true)
    expect(canAccessSection('student','finance')).toBe(true)
    expect(canAccessSection('parent','finance')).toBe(true)
    expect(canAccessSection('teacher','finance')).toBe(false)
  })
  it('keeps settings and user management restricted to admins',()=>{
    for(const role of ['teacher','student','parent'] as UserRole[]){
      expect(canAccessSection(role,'settings')).toBe(false)
      expect(canAccessSection(role,'users')).toBe(false)
    }
  })
  it('labels and admin check',()=>{expect(roleLabels.school_admin.length).toBeGreaterThan(0);expect(isAdminRole('school_admin')).toBe(true);expect(isAdminRole('teacher')).toBe(false)})
})
