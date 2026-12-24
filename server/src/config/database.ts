import mysql, { type Pool } from 'mysql2/promise'

let pool: Pool | undefined

export function getDatabase(): Pool {
  if (!pool) {
    pool = mysql.createPool({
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
    })
  }
  return pool
}

export async function verifyDatabaseConnection(): Promise<void> {
  const connection = await getDatabase().getConnection()
  try {
    await connection.ping()
  } finally {
    connection.release()
  }
}
