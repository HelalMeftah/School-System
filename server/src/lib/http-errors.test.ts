import { describe, expect, it } from 'vitest'
import { classifyHttpError } from './http-errors.js'

describe('classifyHttpError', () => {
  it('maps malformed and oversized JSON bodies to client errors', () => {
    expect(classifyHttpError({ code: 'entity.parse.failed' })?.status).toBe(400)
    expect(classifyHttpError({ code: 'entity.too.large' })?.status).toBe(413)
  })

  it('maps duplicate values in MySQL and SQLite to 409', () => {
    expect(classifyHttpError({ code: 'ER_DUP_ENTRY' })?.status).toBe(409)
    expect(
      classifyHttpError({ code: 'ERR_SQLITE_ERROR', errcode: 2067, message: 'UNIQUE constraint failed: users.email' })?.status,
    ).toBe(409)
  })

  it('maps foreign-key and check violations in SQLite', () => {
    expect(classifyHttpError({ errcode: 787, message: 'FOREIGN KEY constraint failed' })?.status).toBe(409)
    expect(classifyHttpError({ errcode: 275, message: 'CHECK constraint failed: score>=0' })?.status).toBe(400)
  })

  it('maps database connection failures to 503', () => {
    expect(classifyHttpError({ code: 'ECONNREFUSED' })?.status).toBe(503)
  })

  it('leaves unknown errors unclassified', () => {
    expect(classifyHttpError(new Error('boom'))).toBeNull()
    expect(classifyHttpError(null)).toBeNull()
    expect(classifyHttpError('nope')).toBeNull()
  })
})
