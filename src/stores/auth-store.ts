import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type UserRole = 'super_admin' | 'school_admin' | 'teacher' | 'student' | 'parent'

export interface AuthUser {
  id: string
  name: string
  email: string
  role: UserRole
  school: string
}

interface AuthState {
  user: AuthUser | null
  signIn: (role: UserRole, email: string) => void
  signOut: () => void
}

const roleProfiles: Record<UserRole, Omit<AuthUser, 'email'>> = {
  super_admin: { id: 'USR-001', name: 'سارة القحطاني', role: 'super_admin', school: 'إدارة مدار المركزية' },
  school_admin: { id: 'USR-002', name: 'محمد العتيبي', role: 'school_admin', school: 'مدارس الريادة الأهلية' },
  teacher: { id: 'USR-003', name: 'أحمد عبدالله', role: 'teacher', school: 'مدارس الريادة الأهلية' },
  student: { id: 'USR-004', name: 'عبدالله محمد', role: 'student', school: 'مدارس الريادة الأهلية' },
  parent: { id: 'USR-005', name: 'خالد محمد', role: 'parent', school: 'مدارس الريادة الأهلية' },
}

export const roleLabels: Record<UserRole, string> = {
  super_admin: 'مدير النظام',
  school_admin: 'مدير المدرسة',
  teacher: 'معلم',
  student: 'طالب',
  parent: 'ولي أمر',
}

const sectionPermissions: Record<UserRole, readonly string[]> = {
  super_admin: ['dashboard', 'students', 'teachers', 'classes', 'attendance', 'grades'],
  school_admin: ['dashboard', 'students', 'teachers', 'classes', 'attendance', 'grades'],
  teacher: ['dashboard', 'classes', 'attendance', 'grades'],
  student: ['dashboard', 'grades'],
  parent: ['dashboard', 'attendance', 'grades'],
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      signIn: (role, email) => set({ user: { ...roleProfiles[role], email: email.trim().toLowerCase() } }),
      signOut: () => set({ user: null }),
    }),
    {
      name: 'madar-demo-session',
      version: 1,
      partialize: (state) => ({ user: state.user }),
    },
  ),
)

export function canAccessSection(role: UserRole, section: string): boolean {
  return sectionPermissions[role].includes(section)
}
