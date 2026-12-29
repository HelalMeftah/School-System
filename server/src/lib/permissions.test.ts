import { describe, expect, it } from 'vitest'
import { canAccessSection, isAdmin } from './permissions.js'
describe('server permissions',()=>{
  it('only admins manage users',()=>{expect(isAdmin('school_admin')).toBe(true);expect(isAdmin('teacher')).toBe(false);expect(canAccessSection('teacher','users')).toBe(false);expect(canAccessSection('parent','students')).toBe(false)})
})
