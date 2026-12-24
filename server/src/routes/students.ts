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
  created_at: Date
}

const createStudentSchema = z.object({
  studentNumber: z.string().trim().min(1).max(30),
  firstName: z.string().trim().min(1).max(100),
  lastName: z.string().trim().min(1).max(100),
  email: z.email().nullable().optional(),
  phone: z.string().trim().max(30).nullable().optional(),
  status: z.enum(['active', 'suspended', 'graduated']).default('active'),
})

export const studentsRouter = Router()

studentsRouter.get('/', async (_request, response, next) => {
  try {
    const [rows] = await getDatabase().execute<StudentRow[]>(
      'SELECT id, student_number, first_name, last_name, email, phone, status, created_at FROM students ORDER BY created_at DESC',
    )
    response.json({ data: rows })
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
    const [result] = await getDatabase().execute<ResultSetHeader>(
      'INSERT INTO students (student_number, first_name, last_name, email, phone, status) VALUES (?, ?, ?, ?, ?, ?)',
      [
        student.studentNumber,
        student.firstName,
        student.lastName,
        student.email ?? null,
        student.phone ?? null,
        student.status,
      ],
    )
    response.status(201).json({ data: { id: result.insertId, ...student } })
  } catch (error) {
    next(error)
  }
})
