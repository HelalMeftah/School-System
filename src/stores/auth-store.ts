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

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      signIn: (role, email) => set({ user: { ...roleProfiles[role], email } }),
      signOut: () => set({ user: null }),
    }),
    { name: 'madar-demo-session' },
  ),
)

export function canAccessSection(role: UserRole, section: string): boolean {
  if (role === 'super_admin' || role === 'school_admin') return true
  const access: Record<Exclude<UserRole, 'super_admin' | 'school_admin'>, string[]> = {
    teacher: ['dashboard', 'classes', 'attendance', 'grades'],
    student: ['dashboard', 'grades'],
    parent: ['dashboard', 'attendance', 'grades'],
  }
  return access[role].includes(section)
}
