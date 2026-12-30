import { existsSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'\nimport { mkdirSync } from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createBackup, listBackups, restoreBackupFile, rotateBackups, validateBackupFile } from '../electron/backup'
import { normalizeParam, SqliteDatabase, translateSql } from '../server/src/config/sqlite'

describe('translateSql', () => {
  it('translates MySQL dialect used by routes', () => {
    expect(translateSql('SELECT * FROM users FOR UPDATE')).toBe('SELECT * FROM users')
    expect(translateSql('WHERE expires_at>NOW()')).toContain("datetime('now')")
    expect(translateSql('WHERE attendance_date=CURDATE()')).toContain("date('now','localtime')")
    expect(translateSql("SELECT CONCAT(s.first_name,' ',s.last_name) AS n")).toContain("(s.first_name || ' ' || s.last_name)")
    expect(translateSql("INSERT INTO school_settings (setting_key,setting_value) VALUES (?,?) ON DUPLICATE KEY UPDATE setting_value=VALUES(setting_value)"))
      .toContain('ON CONFLICT(setting_key) DO UPDATE SET setting_value=excluded.setting_value')
    expect(translateSql('INSERT INTO attendance (student_id,attendance_date,status) VALUES (?,?,?) ON DUPLICATE KEY UPDATE status=VALUES(status)'))
      .toContain('ON CONFLICT(student_id,attendance_date) DO UPDATE SET status=excluded.status')
  })
  it('normalizes params', () => {
    expect(normalizeParam(true)).toBe(1)
    expect(normalizeParam(false)).toBe(0)
    expect(normalizeParam(undefined)).toBeNull()
    expect(normalizeParam(new Date('2026-12-31T10:00:00Z'))).toBe('2026-12-31 10:00:00')
  })
})

describe('SqliteDatabase + backup/restore', () => {
  let dir: string
  let dbPath: string
  let db: SqliteDatabase
  beforeEach(() => {
    dir = mkdtempSync(path.join(tmpdir(), 'madar-test-'))
    dbPath = path.join(dir, 'madar.db')
    db = new SqliteDatabase(dbPath)
  })
  afterEach(() => {
    db.close()
    rmSync(dir, { recursive: true, force: true })
  })

  it('creates schema, inserts, enforces unique + foreign keys', async () => {
    const [inserted] = await db.execute<{ insertId: number }>(
      "INSERT INTO users (full_name,email,password_hash,role,is_active) VALUES (?,?,?,'school_admin',TRUE)",
      ['Admin', 'admin@test.local', 'hash'],
    )
    expect(inserted.insertId).toBeGreaterThan(0)
    const [rows] = await db.execute<{ email: string; is_active: number }[]>('SELECT email,is_active FROM users')
    expect(rows).toEqual([{ email: 'admin@test.local', is_active: 1 }])
    await expect(db.execute("INSERT INTO users (full_name,email,password_hash,role) VALUES ('x','admin@test.local','h','teacher')"))
      .rejects.toMatchObject({ code: 'ER_DUP_ENTRY' })
    await expect(db.execute("INSERT INTO grades (student_id,subject_id,assessment_name,score,max_score,assessment_date) VALUES (999,999,'t',1,10,'2026-01-01')"))
      .rejects.toMatchObject({ code: 'ER_ROW_IS_REFERENCED_2' })
  })

  it('upserts attendance and settings like MySQL ON DUPLICATE KEY', async () => {
    await db.execute("INSERT INTO students (student_number,first_name,last_name) VALUES ('S1','A','B')")
    await db.execute("INSERT INTO attendance (student_id,attendance_date,status,notes,recorded_by) VALUES (1,'2026-12-31','present',NULL,NULL) ON DUPLICATE KEY UPDATE status=VALUES(status),notes=VALUES(notes),recorded_by=VALUES(recorded_by)")
    await db.execute("INSERT INTO attendance (student_id,attendance_date,status,notes,recorded_by) VALUES (1,'2026-12-31','absent',NULL,NULL) ON DUPLICATE KEY UPDATE status=VALUES(status),notes=VALUES(notes),recorded_by=VALUES(recorded_by)")
    const [rows] = await db.execute<{ status: string }[]>('SELECT status FROM attendance')
    expect(rows).toEqual([{ status: 'absent' }])
    await db.execute("INSERT INTO school_settings (setting_key,setting_value) VALUES ('school_name','أ') ON DUPLICATE KEY UPDATE setting_value=VALUES(setting_value)")
    await db.execute("INSERT INTO school_settings (setting_key,setting_value) VALUES ('school_name','ب') ON DUPLICATE KEY UPDATE setting_value=VALUES(setting_value)")
    const [settings] = await db.execute<{ setting_value: string }[]>("SELECT setting_value FROM school_settings WHERE setting_key='school_name'")
    expect(settings[0]?.setting_value).toBe('ب')
  })

  it('backup validates, restores, and data survives reopen', async () => {
    await db.execute("INSERT INTO students (student_number,first_name,last_name) VALUES ('S1','سارة','محمد')")
    const backupPath = path.join(dir, 'backups', 'madar-backup-20261231-100000.db')
    createBackup(db.db, backupPath)
    expect(existsSync(backupPath)).toBe(true)
    expect(validateBackupFile(backupPath)).toEqual({ ok: true })
    // mutate live data, then restore
    await db.execute("INSERT INTO students (student_number,first_name,last_name) VALUES ('S2','خالد','علي')")
    db.close()
    const { preRestoreCopy } = restoreBackupFile(backupPath, dbPath)
    expect(preRestoreCopy && existsSync(preRestoreCopy)).toBe(true)
    db = new SqliteDatabase(dbPath)
    const [rows] = await db.execute<{ student_number: string }[]>('SELECT student_number FROM students ORDER BY id')
    expect(rows.map((r) => r.student_number)).toEqual(['S1'])
  })

  it('rejects invalid backup files', () => {
    const bad = path.join(dir, 'bad.db')
    writeFileSync(bad, 'not a database')
    expect(validateBackupFile(bad).ok).toBe(false)
    expect(() => restoreBackupFile(bad, dbPath)).toThrow()
  })

  it('rejects directories and ignores symbolic links in the backup list', () => {
    const backupDir = path.join(dir, 'backups')
    const outside = path.join(dir, 'outside.db')
    const directory = path.join(backupDir, 'madar-backup-directory.db')
    const link = path.join(backupDir, 'madar-backup-linked.db')
    writeFileSync(outside, 'not a database')
    mkdirSync(backupDir, { recursive: true })
    mkdirSync(directory)
    symlinkSync(outside, link)
    expect(validateBackupFile(directory).ok).toBe(false)
    expect(listBackups(backupDir)).toEqual([])
  })

  it('rotates old backups keeping the newest', async () => {
    const backupDir = path.join(dir, 'backups')
    for (let i = 0; i < 5; i++) {
      createBackup(db.db, path.join(backupDir, `madar-backup-2026123${i}-100000.db`))
    }
    expect(listBackups(backupDir)).toHaveLength(5)
    rotateBackups(backupDir, 3)
    expect(listBackups(backupDir)).toHaveLength(3)
  })
})
