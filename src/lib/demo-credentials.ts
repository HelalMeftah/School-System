import type { UserRole } from '../stores/auth-store'

export const DEMO_PASSWORD = 'Madar2026'

export const DEMO_ACCOUNTS: Record<UserRole, { email: string; label: string }> = {
  super_admin: { email: 'superadmin@madar.edu', label: 'مدير النظام' },
  school_admin: { email: 'admin@madar.edu', label: 'مدير المدرسة' },
  teacher: { email: 'teacher@madar.edu', label: 'معلم' },
  student: { email: 'student@madar.edu', label: 'طالب' },
  parent: { email: 'parent@madar.edu', label: 'ولي أمر' },
}

export function validateDemoCredentials(role: UserRole, email: string, password: string): string | null {
  const account = DEMO_ACCOUNTS[role]
  if (email.trim().toLowerCase() !== account.email) {
    return `البريد التجريبي لهذا الدور هو: ${account.email}`
  }
  if (password !== DEMO_PASSWORD) {
    return 'كلمة المرور غير صحيحة. استخدم Madar2026'
  }
  return null
}
