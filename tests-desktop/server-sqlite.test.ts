import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

/**
 * End-to-end against the real Express server backed by a real SQLite file:
 * first-admin setup -> login -> create class/student/invoice -> restart -> data persists.
 */
describe('Madar server on SQLite (desktop mode)', () => {
  let dir: string
  let base = ''
  let cookie = ''
  let closeServer: (() => Promise<void>) | undefined

  async function boot() {
    const { startServer } = await import('../server/src/server')
    const running = await startServer(0, '127.0.0.1')
    base = running.url
    closeServer = () => new Promise<void>((resolve) => running.server.close(() => resolve()))
  }
  async function call(method: string, route: string, body?: unknown) {
    const response = await fetch(`${base}${route}`, {
      method,
      headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    const setCookie = response.headers.get('set-cookie')
    if (setCookie) cookie = setCookie.split(';')[0]!
    return { status: response.status, json: (await response.json().catch(() => null)) as Record<string, any> } // eslint-disable-line @typescript-eslint/no-explicit-any
  }

  beforeAll(async () => {
    dir = mkdtempSync(path.join(tmpdir(), 'madar-server-'))
    process.env.DB_DRIVER = 'sqlite'
    process.env.SQLITE_PATH = path.join(dir, 'madar.db')
    process.env.STATIC_DIR = path.join(dir, 'no-static')
    await boot()
  })
  afterAll(async () => {
    await closeServer?.()
    const { closeDatabase } = await import('../server/src/config/database')
    closeDatabase()
    rmSync(dir, { recursive: true, force: true })
  })

  it('needs setup, creates first admin, rejects second setup', async () => {
    expect((await call('GET', '/api/auth/setup-status')).json).toEqual({ needsSetup: true })
    const setup = await call('POST', '/api/auth/setup', {
      schoolName: 'مدرسة الاختبار', fullName: 'مدير النظام', email: 'admin@madar.local', password: 'strong-password-1',
    })
    expect(setup.status).toBe(201)
    expect(setup.json.data.role).toBe('school_admin')
    expect(cookie).toContain('madar_session=')
    const again = await call('POST', '/api/auth/setup', {
      schoolName: 'xx', fullName: 'yy', email: 'other@madar.local', password: 'strong-password-2',
    })
    expect(again.status).toBe(409)
  })

  it('creates class, student, attendance, grade, invoice; reports reflect them', async () => {
    const cls = await call('POST', '/api/classes', { name: '1 / أ', gradeLevel: 'الصف الأول', academicYear: '1448هـ', capacity: 30 })
    expect(cls.status).toBe(201)
    const student = await call('POST', '/api/students', {
      studentNumber: 'S-100', firstName: 'سارة', lastName: 'محمد', classId: cls.json.data.id, status: 'active',
    })
    expect(student.status).toBe(201)
    const studentId = student.json.data.id
    expect((await call('POST', '/api/attendance', { studentId, attendanceDate: new Date().toISOString().slice(0, 10), status: 'present' })).status).toBe(201)
    const subject = await call('POST', '/api/subjects', { name: 'رياضيات', subjectCode: 'MATH' })
    expect((await call('POST', '/api/grades', { studentId, subjectId: subject.json.data.id, assessmentName: 'اختبار قصير', score: 18, maxScore: 20, assessmentDate: '2026-12-31' })).status).toBe(201)
    const invoice = await call('POST', '/api/invoices', { studentId, invoiceNumber: 'INV-1', amount: 1500, dueDate: '2027-01-15', status: 'unpaid' })
    expect(invoice.status).toBe(201)
    expect((await call('PATCH', `/api/invoices/${invoice.json.data.id}/status`, { status: 'paid' })).status).toBe(200)
    const report = await call('GET', '/api/reports/summary')
    expect(report.json.data.students).toBe(1)
    expect(report.json.data.finance.paid).toBe(1500)
    expect(report.json.data.averageGradePercent).toBe(90)
    const summary = await call('GET', '/api/dashboard/summary')
    expect(summary.json.data.attendanceToday.present).toBe(1)
  })

  it('enforces auth and permissions', async () => {
    const saved = cookie; cookie = ''
    expect((await call('GET', '/api/students')).status).toBe(401)
    expect((await call('POST', '/api/auth/login', { email: 'admin@madar.local', password: 'wrong-password' })).status).toBe(401)
    cookie = saved
    const teacher = await call('POST', '/api/users', { fullName: 'معلم', email: 'teacher@madar.local', password: 'teacher-password-1', role: 'teacher' })
    expect(teacher.status).toBe(201)
    cookie = ''
    expect((await call('POST', '/api/auth/login', { email: 'teacher@madar.local', password: 'teacher-password-1' })).status).toBe(200)
    expect((await call('GET', '/api/users')).status).toBe(403)
    expect((await call('GET', '/api/invoices')).status).toBe(403)
    expect((await call('GET', '/api/students')).status).toBe(200)
  })

  it('data persists after server + database restart', async () => {
    await closeServer?.()
    const { closeDatabase } = await import('../server/src/config/database')
    closeDatabase()
    cookie = ''
    await boot()
    expect((await call('GET', '/api/auth/setup-status')).json).toEqual({ needsSetup: false })
    expect((await call('POST', '/api/auth/login', { email: 'admin@madar.local', password: 'strong-password-1' })).status).toBe(200)
    const students = await call('GET', '/api/students')
    expect(students.json.data).toHaveLength(1)
    expect(students.json.data[0].studentNumber).toBe('S-100')
  })

  it('changing the password revokes other sessions but keeps the current one', async () => {
    // A second, independent login (another device).
    const otherLogin = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@madar.local', password: 'strong-password-1' }),
    })
    expect(otherLogin.status).toBe(200)
    const otherCookie = otherLogin.headers.get('set-cookie')!.split(';')[0]!
    expect(otherCookie).not.toBe(cookie)

    const changed = await call('POST', '/api/auth/change-password', {
      currentPassword: 'strong-password-1',
      newPassword: 'strong-password-2',
    })
    expect(changed.status).toBe(200)

    const otherMe = await fetch(`${base}/api/auth/me`, { headers: { Cookie: otherCookie } })
    expect(otherMe.status).toBe(401)
    expect((await call('GET', '/api/auth/me')).status).toBe(200)
    expect((await call('POST', '/api/auth/login', { email: 'admin@madar.local', password: 'strong-password-1' })).status).toBe(401)
    expect((await call('POST', '/api/auth/login', { email: 'admin@madar.local', password: 'strong-password-2' })).status).toBe(200)
  })
})
