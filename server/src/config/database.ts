import path from 'node:path'
import type { Pool } from 'mysql2/promise'
import { SqliteDatabase, type Database, type DbConnection } from './sqlite.js'

export type { Database, DbConnection, DbResult } from './sqlite.js'

/**
 * Two drivers behind one interface:
 * - DB_DRIVER=sqlite (desktop app): local SQLite file, no server needed.
 * - DB_DRIVER=mysql (default, Docker/local server): existing MySQL deployment.
 */
let database: Database | undefined
let sqlite: SqliteDatabase | undefined

export function sqlitePath(): string {
  return process.env.SQLITE_PATH ?? path.resolve(process.cwd(), 'data', 'madar.db')
}

class MysqlDatabase implements Database {
  private poolPromise: Promise<Pool> | undefined
  private pool() {
    if (!this.poolPromise) {
      this.poolPromise = import('mysql2/promise').then((mysql) => mysql.createPool({
        host: process.env.DB_HOST ?? '127.0.0.1',
        port: Number(process.env.DB_PORT ?? 3306),
        user: process.env.DB_USER ?? 'madar_app',
        password: process.env.DB_PASSWORD ?? '',
        database: process.env.DB_NAME ?? 'madar_school',
        waitForConnections: true,
        connectionLimit: 10,
        queueLimit: 0,
        charset: 'utf8mb4',
        timezone: 'Z',
        decimalNumbers: true,
      }))
    }
    return this.poolPromise
  }
  async execute<T>(sql: string, params: unknown[] = []): Promise<[T, unknown]> {
    const pool = await this.pool()
    const [rows, fields] = await pool.execute(sql, params as never[])
    return [rows as T, fields]
  }
  async getConnection(): Promise<DbConnection> {
    const pool = await this.pool()
    const conn = await pool.getConnection()
    return {
      execute: async <T>(sql: string, params: unknown[] = []): Promise<[T, unknown]> => {
        const [rows, fields] = await conn.execute(sql, params as never[])
        return [rows as T, fields]
      },
      beginTransaction: () => conn.beginTransaction(),
      commit: () => conn.commit(),
      rollback: () => conn.rollback(),
      release: () => conn.release(),
    }
  }
  async ping(): Promise<void> {
    const pool = await this.pool()
    const conn = await pool.getConnection()
    try { await conn.ping() } finally { conn.release() }
  }
}

export function getDatabase(): Database {
  if (!database) {
    if ((process.env.DB_DRIVER ?? 'mysql').toLowerCase() === 'sqlite') {
      sqlite = new SqliteDatabase(sqlitePath())
      database = sqlite
    } else {
      database = new MysqlDatabase()
    }
  }
  return database
}

/** Desktop only: direct handle for backup/restore in the Electron main process. */
export function getSqliteDatabase(): SqliteDatabase | undefined {
  getDatabase()
  return sqlite
}

export function closeDatabase(): void {
  sqlite?.close()
  sqlite = undefined
  database = undefined
}

export async function verifyDatabaseConnection(): Promise<void> {
  const db = getDatabase()
  if (db instanceof MysqlDatabase) await db.ping()
  else await db.execute('SELECT 1 AS ok')
}
