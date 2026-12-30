declare module '*dist-server/server.js' {
  import type { Server } from 'node:http'
  export function startServer(port?: number, host?: string): Promise<{ server: Server; port: number; url: string }>
}
declare module '*dist-server/config/database.js' {
  import type { DatabaseSync } from 'node:sqlite'
  export function getSqliteDatabase(): { db: DatabaseSync; checkpoint(): void; close(): void } | undefined
  export function closeDatabase(): void
}
