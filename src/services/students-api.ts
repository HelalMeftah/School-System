import type { Student } from '../data/mock-data'

interface ApiStudent {
  id: number
  studentNumber: string
  firstName: string
  lastName: string
  email: string | null
  phone: string | null
  status: 'active' | 'suspended' | 'graduated'
  grade?: string | null
  className?: string | null
}

export interface NewStudentInput {
  name: string
  grade: string
  phone?: string
}

const API_BASE_URL = (import.meta.env.VITE_API_URL ?? 'http://localhost:4000/api').replace(/\/$/, '')

function mapStudent(record: ApiStudent): Student {
  const name = `${record.firstName} ${record.lastName}`.trim()
  const initials = name.split(/\s+/).slice(0, 2).map((part) => part[0] ?? '').join('')
  return {
    id: record.studentNumber,
    name,
    grade: record.grade ?? 'غير محدد',
    className: record.className ?? 'غير محدد',
    status: record.status === 'active' ? 'نشط' : record.status === 'suspended' ? 'معلّق' : 'متخرج',
    attendance: '—',
    avatar: initials,
    color: 'blue',
    guardian: '—',
    phone: record.phone ?? '',
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers: {
        Accept: 'application/json',
        ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
        ...init?.headers,
      },
    })
  } catch {
    throw new Error('تعذر الاتصال بالخادم. تحقق من تشغيل API وقاعدة البيانات.')
  }

  const payload: unknown = await response.json().catch(() => null)
  if (!response.ok) {
    const message =
      typeof payload === 'object' &&
      payload !== null &&
      'error' in payload &&
      typeof payload.error === 'string'
        ? payload.error
        : 'حدث خطأ أثناء تنفيذ الطلب.'
    throw new Error(message)
  }
  return payload as T
}

export async function getStudents(): Promise<Student[]> {
  const result = await request<{ data: ApiStudent[] }>('/students')
  return result.data.map(mapStudent)
}

export async function createStudent(input: NewStudentInput): Promise<Student> {
  const nameParts = input.name.trim().split(/\s+/)
  const firstName = nameParts.shift() ?? ''
  const lastName = nameParts.join(' ') || firstName
  const studentNumber = `ST-${new Date().getFullYear()}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`
  const result = await request<{ data: ApiStudent }>('/students', {
    method: 'POST',
    body: JSON.stringify({
      studentNumber,
      firstName,
      lastName,
      phone: input.phone?.trim() || null,
      status: 'active',
      gradeLevel: input.grade,
    }),
  })
  return mapStudent(result.data)
}
