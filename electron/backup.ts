import { closeSync, copyFileSync, existsSync, lstatSync, mkdirSync, openSync, readSync, readdirSync, rmSync, statSync } from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'

export const REQUIRED_TABLES = ['users', 'students', 'teachers', 'classes', 'subjects', 'attendance', 'grades', 'fee_invoices', 'school_settings', 'sessions', 'audit_logs'] as const

export function backupFileName(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `madar-backup-${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}.db`
}

/** Consistent online backup via VACUUM INTO (safe while the app is running). */
export function createBackup(db: DatabaseSync, destination: string): string {
  mkdirSync(path.dirname(path.resolve(destination)), { recursive: true })
  if (existsSync(destination)) rmSync(destination)
  db.exec(`VACUUM INTO '${destination.replace(/'/g, "''")}'`)
  return destination
}

export function listBackups(backupDir: string): { name: string; path: string; size: number; modifiedAt: string }[] {
  if (!existsSync(backupDir)) return []
  return readdirSync(backupDir)
    .filter((name) => /^madar-backup-.*\.db$/.test(name))
    .filter((name) => {
      try { return lstatSync(path.join(backupDir, name)).isFile() } catch { return false }
    })
    .map((name) => {
      const full = path.join(backupDir, name)
      const stat = statSync(full)
      return { name, path: full, size: stat.size, modifiedAt: stat.mtime.toISOString() }
    })
    .sort((a, b) => b.modifiedAt.localeCompare(a.modifiedAt))
}

/** Keep the newest `keep` automatic backups, delete the rest. */
export function rotateBackups(backupDir: string, keep = 14): number {
  const backups = listBackups(backupDir)
  let removed = 0
  for (const old of backups.slice(keep)) {
    try { rmSync(old.path); removed++ } catch { /* ignore */ }
  }
  return removed
}

export function latestBackupAgeMs(backupDir: string, now = Date.now()): number | null {
  const [latest] = listBackups(backupDir)
  if (!latest) return null
  return now - new Date(latest.modifiedAt).getTime()
}

/** Validate that a file is a healthy Madar SQLite database before restoring it. */
export function validateBackupFile(filePath: string): { ok: true } | { ok: false; error: string } {
  if (!existsSync(filePath)) return { ok: false, error: 'الملف غير موجود.' }
  let fd: number | undefined
  try {
    if (!lstatSync(filePath).isFile()) return { ok: false, error: 'مسار النسخة الاحتياطية لا يشير إلى ملف عادي.' }
    const headerBuffer = Buffer.alloc(16)
    fd = openSync(filePath, 'r')
    const bytesRead = readSync(fd, headerBuffer, 0, 16, 0)
    if (bytesRead !== 16 || headerBuffer.toString('utf8') !== 'SQLite format 3\u0000') {
      return { ok: false, error: 'هذا الملف ليس قاعدة بيانات SQLite صالحة.' }
    }
  } catch {
    return { ok: false, error: 'تعذر قراءة ملف النسخة الاحتياطية.' }
  } finally {
    if (fd !== undefined) closeSync(fd)
  }
  let db: DatabaseSync | undefined
  try {
    db = new DatabaseSync(filePath, { readOnly: true })
    const integrity = db.prepare('PRAGMA integrity_check').get() as { integrity_check?: string } | undefined
    if (integrity?.integrity_check !== 'ok') return { ok: false, error: 'فحص سلامة قاعدة البيانات فشل؛ الملف تالف.' }
    const rows = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as { name: string }[]
    const tables = new Set(rows.map((r) => r.name))
    const missing = REQUIRED_TABLES.filter((t) => !tables.has(t))
    if (missing.length > 0) return { ok: false, error: `الملف لا يحتوي جداول مدار الأساسية (${missing.join(', ')}).` }
    return { ok: true }
  } catch {
    return { ok: false, error: 'تعذر فتح ملف النسخة الاحتياطية.' }
  } finally {
    try { db?.close() } catch { /* ignore */ }
  }
}

/**
 * Replace the live database file with a validated backup.
 * Caller must close the live DB first; a pre-restore copy is kept beside it.
 */
export function restoreBackupFile(backupPath: string, liveDbPath: string): { preRestoreCopy: string | null } {
  const validation = validateBackupFile(backupPath)
  if (!validation.ok) throw new Error(validation.error)
  let preRestoreCopy: string | null = null
  if (existsSync(liveDbPath)) {
    preRestoreCopy = `${liveDbPath}.pre-restore-${Date.now()}`
    copyFileSync(liveDbPath, preRestoreCopy)
  }
  for (const suffix of ['-wal', '-shm']) {
    if (existsSync(liveDbPath + suffix)) rmSync(liveDbPath + suffix)
  }
  copyFileSync(backupPath, liveDbPath)
  return { preRestoreCopy }
}
