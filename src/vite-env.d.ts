/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_APP_NAME: string
  readonly VITE_DEFAULT_LOCALE: 'ar' | 'en'
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

/** Exposed by the Electron preload script (desktop app only). */
interface MadarDesktopApi {
  isDesktop: true
  appInfo(): Promise<{ version: string; platform: string; databasePath: string; backupDir: string }>
  backupNow(): Promise<{ ok: boolean; path?: string; error?: string }>
  backupToFile(): Promise<{ ok: boolean; path?: string; canceled?: boolean; error?: string }>
  listBackups(): Promise<{ name: string; path: string; size: number; modifiedAt: string }[]>
  restoreFromFile(): Promise<{ ok: boolean; canceled?: boolean; error?: string }>
  restoreBackup(backupPath: string): Promise<{ ok: boolean; error?: string }>
  print(): Promise<{ ok: boolean }>
}

interface Window {
  madarDesktop?: MadarDesktopApi
}
