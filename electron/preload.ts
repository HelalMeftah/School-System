import { contextBridge, ipcRenderer } from 'electron'

export interface MadarDesktopApi {
  isDesktop: true
  appInfo(): Promise<{ version: string; platform: string; databasePath: string; backupDir: string }>
  backupNow(): Promise<{ ok: boolean; path?: string; error?: string }>
  backupToFile(): Promise<{ ok: boolean; path?: string; canceled?: boolean; error?: string }>
  listBackups(): Promise<{ name: string; path: string; size: number; modifiedAt: string }[]>
  restoreFromFile(): Promise<{ ok: boolean; canceled?: boolean; error?: string }>
  restoreBackup(backupPath: string): Promise<{ ok: boolean; error?: string }>
  print(): Promise<{ ok: boolean }>
}

const api: MadarDesktopApi = {
  isDesktop: true,
  appInfo: () => ipcRenderer.invoke('madar:app-info'),
  backupNow: () => ipcRenderer.invoke('madar:backup-now'),
  backupToFile: () => ipcRenderer.invoke('madar:backup-to-file'),
  listBackups: () => ipcRenderer.invoke('madar:list-backups'),
  restoreFromFile: () => ipcRenderer.invoke('madar:restore-from-file'),
  restoreBackup: (backupPath) => ipcRenderer.invoke('madar:restore-backup', backupPath),
  print: () => ipcRenderer.invoke('madar:print'),
}

contextBridge.exposeInMainWorld('madarDesktop', api)
