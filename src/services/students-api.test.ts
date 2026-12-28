import { afterEach, describe, expect, it, vi } from 'vitest'
import { createStudent, getStudents } from './students-api'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('students API client', () => {
  it('maps database student records into the UI model', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
      new Response(JSON.stringify({
        data: [{
          id: 12,
          studentNumber: 'ST-2026-0012',
          firstName: 'ليان',
          lastName: 'العتيبي',
          email: null,
          phone: '0500000000',
          status: 'active',
          grade: 'الصف الثالث',
          className: '3 / أ',
        }],
      }), { status: 200, headers: { 'Content-Type': 'application/json' } }),
    ))

    await expect(getStudents()).resolves.toMatchObject([{
      id: 'ST-2026-0012',
      name: 'ليان العتيبي',
      grade: 'الصف الثالث',
      className: '3 / أ',
      status: 'نشط',
    }])
  })

  it('sends a create request and maps the created record', async () => {
    vi.stubGlobal('fetch', vi.fn().mockImplementation(async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as { firstName: string; lastName: string; gradeLevel: string }
      expect(body.gradeLevel).toBe('الصف الرابع')
      return new Response(JSON.stringify({
        data: {
          id: 13,
          studentNumber: 'ST-2026-0013',
          firstName: body.firstName,
          lastName: body.lastName,
          email: null,
          phone: null,
          status: 'active',
          grade: null,
          className: null,
        },
      }), { status: 201, headers: { 'Content-Type': 'application/json' } })
    }))

    await expect(createStudent({ name: 'سارة محمد', grade: 'الصف الرابع' })).resolves.toMatchObject({
      name: 'سارة محمد',
      id: 'ST-2026-0013',
    })
  })

  it('reports a useful message when the API is unavailable', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Network error')))
    await expect(getStudents()).rejects.toThrow('تعذر الاتصال بالخادم')
  })
})
