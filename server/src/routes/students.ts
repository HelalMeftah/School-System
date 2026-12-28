import { Router } from 'express'
import type { ResultSetHeader, RowDataPacket } from 'mysql2'
import { z } from 'zod'
import { getDatabase } from '../config/database.js'

interface StudentRow extends RowDataPacket {
  id: number
  student_number: string
  first_name: string
  last_name: string
  email: string | null
  phone: string | null
  status: 'active' | 'suspended' | 'graduated'
  class_name: string | null
  grade_level: string | null
  created_at: Date
}

const createStudentSchema = z.object({
  studentNumber: z.string().trim().min(1).max(30),
  firstName: z.string().trim().min(1).max(100),
  lastName: z.string().trim().min(1).max(100),
  email: z.email().nullable().optional(),
  phone: z.string().trim().max(30).nullable().optional(),
  status: z.enum(['active', 'suspended', 'graduated']).default('active'),
  gradeLevel: z.string().trim().max(60).optional(),
})

function serializeStudent(row: StudentRow) {
  return {
    id: row.id,
    studentNumber: row.student_number,
    firstName: row.first_name,
    lastName: row.last_name,
    email: row.email,
    phone: row.phone,
    status: row.status,
    className: row.class_name,
    grade: row.grade_level,
    createdAt: row.created_at,
  }
}

export const studentsRouter = Router()

studentsRouter.get('/', async (_request, response, next) => {
  try {
    const [rows] = await getDatabase().execute<StudentRow[]>(
      `SELECT s.id, s.student_number, s.first_name, s.last_name, s.email, s.phone,
              s.status, c.name AS class_name, c.grade_level, s.created_at
       FROM students s
       LEFT JOIN classes c ON c.id = s.class_id
       ORDER BY s.created_at DESC`,
    )
    response.json({ data: rows.map(serializeStudent) })
  } catch (error) {
    next(error)
  }
})

studentsRouter.post('/', async (request, response, next) => {
  const parsed = createStudentSchema.safeParse(request.body)
  if (!parsed.success) {
    response.status(400).json({ error: 'Invalid student data', details: parsed.error.flatten() })
    return
  }

  try {
    const student = parsed.data
    let classId: number | null = null
    if (student.gradeLevel) {
      const [classRows] = await getDatabase().execute<(RowDataPacket & { id: number })[]>(
        'SELECT id FROM classes WHERE grade_level = ? ORDER BY id LIMIT 1',
        [student.gradeLevel],
      )
      classId = classRows[0]?.id ?? null
    }
    const [result] = await getDatabase().execute<ResultSetHeader>(
      'INSERT INTO students (class_id, student_number, first_name, last_name, email, phone, status) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [
        classId,
        student.studentNumber,
        student.firstName,
        student.lastName,
        student.email ?? null,
        student.phone ?? null,
        student.status,
      ],
    )
    const [rows] = await getDatabase().execute<StudentRow[]>(
      `SELECT s.id, s.student_number, s.first_name, s.last_name, s.email, s.phone,
              s.status, c.name AS class_name, c.grade_level, s.created_at
       FROM students s
       LEFT JOIN classes c ON c.id = s.class_id
       WHERE s.id = ? LIMIT 1`,
      [result.insertId],
    )
    response.status(201).json({ data: serializeStudent(rows[0]!) })
  } catch (error) {
    next(error)
  }
})
