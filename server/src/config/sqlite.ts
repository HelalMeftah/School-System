import { mkdirSync } from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'

export interface DbResult { insertId: number; affectedRows: number }
export interface DbConnection {
  execute<T>(sql: string, params?: unknown[]): Promise<[T, unknown]>
  beginTransaction(): Promise<void>
  commit(): Promise<void>
  rollback(): Promise<void>
  release(): void
}
export interface Database {
  execute<T>(sql: string, params?: unknown[]): Promise<[T, unknown]>
  getConnection(): Promise<DbConnection>
}

/** SQLite schema mirroring database/schema.sql (MySQL). Keep both in sync. */
export const SQLITE_SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('super_admin','school_admin','teacher','student','parent')),
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS teachers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER UNIQUE REFERENCES users(id) ON DELETE SET NULL,
  employee_number TEXT NOT NULL UNIQUE,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  specialization TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','on_leave','inactive')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS classes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  grade_level TEXT NOT NULL,
  academic_year TEXT NOT NULL,
  capacity INTEGER NOT NULL DEFAULT 30,
  homeroom_teacher_id INTEGER REFERENCES teachers(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS students (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER UNIQUE REFERENCES users(id) ON DELETE SET NULL,
  guardian_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  class_id INTEGER REFERENCES classes(id) ON DELETE SET NULL,
  student_number TEXT NOT NULL UNIQUE,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  date_of_birth TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','suspended','graduated')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_students_class ON students(class_id);
CREATE TABLE IF NOT EXISTS subjects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  subject_code TEXT NOT NULL UNIQUE
);
CREATE TABLE IF NOT EXISTS class_subjects (
  class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  subject_id INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  teacher_id INTEGER REFERENCES teachers(id) ON DELETE SET NULL,
  PRIMARY KEY (class_id, subject_id)
);
CREATE TABLE IF NOT EXISTS attendance (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  attendance_date TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('present','absent','late','excused')),
  notes TEXT,
  recorded_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (student_id, attendance_date)
);
CREATE TABLE IF NOT EXISTS grades (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  subject_id INTEGER NOT NULL REFERENCES subjects(id) ON DELETE RESTRICT,
  assessment_name TEXT NOT NULL,
  score REAL NOT NULL,
  max_score REAL NOT NULL,
  assessment_date TEXT NOT NULL,
  recorded_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  CHECK (score >= 0 AND max_score > 0 AND score <= max_score)
);
CREATE TABLE IF NOT EXISTS fee_invoices (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE RESTRICT,
  invoice_number TEXT NOT NULL UNIQUE,
  amount REAL NOT NULL,
  due_date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'unpaid' CHECK (status IN ('unpaid','partial','paid','overdue')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id INTEGER,
  details TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_audit_created_at ON audit_logs(created_at);
CREATE TABLE IF NOT EXISTS school_settings (
  setting_key TEXT PRIMARY KEY,
  setting_value TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);
`

const CONFLICT_TARGETS: Record<string, string> = {
  school_settings: 'setting_key',
  attendance: 'student_id,attendance_date',
}

/** Translate the small MySQL dialect used by the routes into SQLite SQL. */
export function translateSql(sql: string): string {
  let out = sql
    .replace(/\s+FOR UPDATE\b/gi, '')
    .replace(/\bNOW\(\)/gi, "datetime('now')")
    .replace(/\bCURDATE\(\)/gi, "date('now','localtime')")
    .replace(/\bCONCAT\(([^()]*)\)/gi, (_m, args: string) => `(${args.split(',').map((a) => a.trim()).join(' || ')})`)
  const dup = out.match(/INSERT INTO\s+(\w+)[\s\S]*?ON DUPLICATE KEY UPDATE\s+([\s\S]*)$/i)
  if (dup) {
    const table = dup[1]!.toLowerCase()
    const target = CONFLICT_TARGETS[table]
    if (!target) throw new Error(`No SQLite conflict target mapped for table ${table}`)
    const assignments = dup[2]!.replace(/VALUES\((\w+)\)/gi, 'excluded.$1')
    out = out.replace(/ON DUPLICATE KEY UPDATE\s+[\s\S]*$/i, `ON CONFLICT(${target}) DO UPDATE SET ${assignments}`)
  }
  return out
}

export function normalizeParam(value: unknown): string | number | bigint | null | Uint8Array {
  if (value === undefined || value === null) return null
  if (typeof value === 'boolean') return value ? 1 : 0
  if (value instanceof Date) return value.toISOString().replace('T', ' ').slice(0, 19)
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'bigint' || value instanceof Uint8Array) return value
  return JSON.stringify(value)
}

function mapError(error: unknown): unknown {
  const message = error instanceof Error ? error.message : String(error)
  const code = /UNIQUE constraint failed/i.test(message)
    ? 'ER_DUP_ENTRY'
    : /FOREIGN KEY constraint failed/i.test(message)
      ? 'ER_ROW_IS_REFERENCED_2'
      : undefined
  if (code && error instanceof Error) (error as Error & { code?: string }).code = code
  return error
}

export class SqliteDatabase implements Database, DbConnection {
  readonly db: DatabaseSync
  private inTransaction = false

  constructor(public readonly filePath: string) {
    if (filePath !== ':memory:') mkdirSync(path.dirname(path.resolve(filePath)), { recursive: true })
    this.db = new DatabaseSync(filePath)
    this.db.exec('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000; PRAGMA synchronous=NORMAL;')
    this.db.exec(SQLITE_SCHEMA)
  }

  async execute<T>(sql: string, params: unknown[] = []): Promise<[T, unknown]> {
    try {
      const statement = this.db.prepare(translateSql(sql))
      const bound = params.map(normalizeParam)
      if (/^\s*(SELECT|WITH|PRAGMA)/i.test(sql)) {
        return [statement.all(...bound) as T, undefined]
      }
      const result = statement.run(...bound)
      const info: DbResult = { insertId: Number(result.lastInsertRowid), affectedRows: Number(result.changes) }
      return [info as T, undefined]
    } catch (error) {
      throw mapError(error)
    }
  }

  async getConnection(): Promise<DbConnection> { return this }
  async beginTransaction(): Promise<void> {
    if (!this.inTransaction) { this.db.exec('BEGIN IMMEDIATE'); this.inTransaction = true }
  }
  async commit(): Promise<void> {
    if (this.inTransaction) { this.db.exec('COMMIT'); this.inTransaction = false }
  }
  async rollback(): Promise<void> {
    if (this.inTransaction) { this.db.exec('ROLLBACK'); this.inTransaction = false }
  }
  release(): void { /* single shared connection */ }

  checkpoint(): void {
    try { this.db.exec('PRAGMA wal_checkpoint(TRUNCATE)') } catch { /* best effort */ }
  }
  close(): void {
    try { this.checkpoint(); this.db.close() } catch { /* already closed */ }
  }
}
