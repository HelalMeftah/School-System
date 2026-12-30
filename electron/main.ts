import { createHash } from 'node:crypto'
import { existsSync, mkdirSync } from 'node:fs'
import type { Server } from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { app, BrowserWindow, dialog, ipcMain, Menu, session, shell, type IpcMainInvokeEvent } from 'electron'
import { backupFileName, createBackup, latestBackupAgeMs, listBackups, restoreBackupFile, rotateBackups } from './backup.js'

const here = path.dirname(fileURLToPath(import.meta.url))
const isDev = !app.isPackaged && process.env.MADAR_DEV === '1'

let mainWindow: BrowserWindow | null = null
let httpServer: Server | null = null
let serverUrl = ''
let quitting = false

// Data lives in userData: survives updates and normal uninstall
// (electron-builder NSIS deleteAppDataOnUninstall=false).
const userDataDir = () => app.getPath('userData')
const databasePath = () => path.join(userDataDir(), 'madar.db')
const backupDir = () => path.join(userDataDir(), 'backups')

import type { DatabaseSync } from 'node:sqlite'
type SqliteHandle = { db: DatabaseSync; checkpoint(): void; close(): void }
let sqliteHandle: SqliteHandle | undefined
let closeDatabaseFn: (() => void) | undefined

async function startLocalServer(): Promise<string> {
  mkdirSync(userDataDir(), { recursive: true })
  mkdirSync(backupDir(), { recursive: true })
  process.env.DB_DRIVER = 'sqlite'
  process.env.SQLITE_PATH = databasePath()
  process.env.STATIC_DIR = isDev ? path.resolve(here, '..', 'dist') : path.join(process.resourcesPath, 'app.asar', 'dist')
  process.env.HOST = '127.0.0.1'
  const serverModule = await import('../dist-server/server.js')
  const databaseModule = await import('../dist-server/config/database.js')
  const running = await serverModule.startServer(0, '127.0.0.1')
  httpServer = running.server
  sqliteHandle = databaseModule.getSqliteDatabase() as SqliteHandle | undefined
  closeDatabaseFn = databaseModule.closeDatabase
  return running.url
}

function autoBackup(reason: string): void {
  try {
    if (!sqliteHandle || !existsSync(databasePath())) return
    const destination = path.join(backupDir(), backupFileName())
    createBackup(sqliteHandle.db, destination)
    rotateBackups(backupDir(), 14)
    console.log(`[madar] automatic backup (${reason}): ${destination}`)
  } catch (error) {
    console.error('[madar] automatic backup failed', error)
  }
}

/** Only the signed-in admin (verified via the httpOnly session cookie) may backup/restore. */
async function requireAdminSession(): Promise<boolean> {
  try {
    if (!sqliteHandle || !serverUrl) return false
    const cookies = await session.defaultSession.cookies.get({ url: serverUrl, name: 'madar_session' })
    const token = cookies[0]?.value
    if (!token) return false
    const tokenHash = createHash('sha256').update(token).digest('hex')
    const row = sqliteHandle.db.prepare(
      `SELECT u.role AS role, u.is_active AS isActive FROM sessions s JOIN users u ON u.id=s.user_id
       WHERE s.token_hash=? AND s.expires_at>datetime('now') LIMIT 1`,
    ).get(tokenHash) as { role: string; isActive: number } | undefined
    return !!row && row.isActive === 1 && (row.role === 'super_admin' || row.role === 'school_admin')
  } catch {
    return false
  }
}

function isTrustedUrl(candidate: string): boolean {
  try {
    return serverUrl !== '' && new URL(candidate).origin === new URL(serverUrl).origin
  } catch {
    return false
  }
}

function trustedSender(event: IpcMainInvokeEvent): boolean {
  return isTrustedUrl(event.senderFrame?.url ?? '')
}

async function guardAdmin(event: IpcMainInvokeEvent): Promise<string | null> {
  if (!trustedSender(event)) return 'طلب غير موثوق.'
  if (!(await requireAdminSession())) return 'هذه العملية مخصصة للمدير بعد تسجيل الدخول.'
  return null
}

async function performRestore(sourcePath: string): Promise<{ ok: boolean; error?: string }> {
  try {
    autoBackup('pre-restore')
    closeDatabaseFn?.()
    sqliteHandle = undefined
    httpServer?.close()
    restoreBackupFile(sourcePath, databasePath())
    // Relaunch so every layer reopens the restored database cleanly.
    app.relaunch()
    quitting = true
    app.exit(0)
    return { ok: true }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'تعذرت الاستعادة.' }
  }
}

function registerIpc(): void {
  ipcMain.handle('madar:app-info', async (event) => {
    if (!trustedSender(event)) throw new Error('untrusted')
    return { version: app.getVersion(), platform: process.platform, databasePath: databasePath(), backupDir: backupDir() }
  })
  ipcMain.handle('madar:backup-now', async (event) => {
    const denied = await guardAdmin(event)
    if (denied) return { ok: false, error: denied }
    try {
      const destination = path.join(backupDir(), backupFileName())
      createBackup(sqliteHandle!.db, destination)
      rotateBackups(backupDir(), 14)
      return { ok: true, path: destination }
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : 'تعذر إنشاء النسخة الاحتياطية.' }
    }
  })
  ipcMain.handle('madar:backup-to-file', async (event) => {
    const denied = await guardAdmin(event)
    if (denied) return { ok: false, error: denied }
    const result = await dialog.showSaveDialog(mainWindow!, {
      title: 'حفظ نسخة احتياطية من مدار',
      defaultPath: backupFileName(),
      filters: [{ name: 'Madar backup', extensions: ['db'] }],
    })
    if (result.canceled || !result.filePath) return { ok: false, canceled: true }
    try {
      createBackup(sqliteHandle!.db, result.filePath)
      return { ok: true, path: result.filePath }
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : 'تعذر حفظ النسخة الاحتياطية.' }
    }
  })
  ipcMain.handle('madar:list-backups', async (event) => {
    const denied = await guardAdmin(event)
    if (denied) return []
    return listBackups(backupDir())
  })
  ipcMain.handle('madar:restore-from-file', async (event) => {
    const denied = await guardAdmin(event)
    if (denied) return { ok: false, error: denied }
    const result = await dialog.showOpenDialog(mainWindow!, {
      title: 'استعادة نسخة احتياطية من مدار',
      properties: ['openFile'],
      filters: [{ name: 'Madar backup', extensions: ['db'] }],
    })
    const chosen = result.filePaths[0]
    if (result.canceled || !chosen) return { ok: false, canceled: true }
    const confirm = await dialog.showMessageBox(mainWindow!, {
      type: 'warning',
      buttons: ['استعادة وإعادة تشغيل', 'إلغاء'],
      defaultId: 1,
      cancelId: 1,
      message: 'استعادة النسخة الاحتياطية؟',
      detail: 'ستُستبدل البيانات الحالية ببيانات النسخة المختارة، وسيُحفظ نسخ احتياطي من البيانات الحالية أولًا، ثم يُعاد تشغيل مدار.',
    })
    if (confirm.response !== 0) return { ok: false, canceled: true }
    return performRestore(chosen)
  })
  ipcMain.handle('madar:restore-backup', async (event, backupPath: unknown) => {
    const denied = await guardAdmin(event)
    if (denied) return { ok: false, error: denied }
    if (typeof backupPath !== 'string' || !path.resolve(backupPath).startsWith(path.resolve(backupDir()) + path.sep)) {
      return { ok: false, error: 'مسار نسخة احتياطية غير صالح.' }
    }
    const confirm = await dialog.showMessageBox(mainWindow!, {
      type: 'warning',
      buttons: ['استعادة وإعادة تشغيل', 'إلغاء'],
      defaultId: 1,
      cancelId: 1,
      message: 'استعادة هذه النسخة الاحتياطية؟',
      detail: 'ستُستبدل البيانات الحالية، ويُحفظ نسخ احتياطي منها أولًا، ثم يُعاد تشغيل مدار.',
    })
    if (confirm.response !== 0) return { ok: false, canceled: true }
    return performRestore(backupPath)
  })
  ipcMain.handle('madar:print', async (event) => {
    if (!trustedSender(event)) return { ok: false }
    mainWindow?.webContents.print({ printBackground: true })
    return { ok: true }
  })
}

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 1024,
    minHeight: 640,
    show: false,
    autoHideMenuBar: true,
    title: 'مَدار | نظام الإدارة المدرسية',
    icon: path.join(here, '..', 'build', 'icon.png'),
    webPreferences: {
      preload: path.join(here, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
    },
  })
  mainWindow.once('ready-to-show', () => mainWindow?.show())
  // Block navigation away from the local app and external window opening.
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (!isTrustedUrl(url)) event.preventDefault()
  })
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//.test(url) && !isTrustedUrl(url)) void shell.openExternal(url)
    return { action: 'deny' }
  })
  mainWindow.webContents.session.setPermissionRequestHandler((_wc, _permission, callback) => callback(false))
  void mainWindow.loadURL(serverUrl)
  mainWindow.on('closed', () => { mainWindow = null })
}

app.setName('Madar')
app.setPath('userData', path.join(app.getPath('appData'), 'Madar'))
const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore()
      mainWindow.focus()
    }
  })

  app.whenReady().then(async () => {
    Menu.setApplicationMenu(null)
    try {
      serverUrl = await startLocalServer()
    } catch (error) {
      console.error('[madar] failed to start local server', error)
      dialog.showErrorBox('مدار', 'تعذر بدء قاعدة البيانات المحلية. أعد تشغيل التطبيق، وإذا استمرت المشكلة استعد نسخة احتياطية.')
      app.quit()
      return
    }
    registerIpc()
    // Daily automatic backup if the newest one is older than 24h.
    const age = latestBackupAgeMs(backupDir())
    if (age === null || age > 24 * 60 * 60 * 1000) autoBackup('daily')
    setInterval(() => {
      const currentAge = latestBackupAgeMs(backupDir())
      if (currentAge === null || currentAge > 24 * 60 * 60 * 1000) autoBackup('daily')
    }, 60 * 60 * 1000).unref()
    createWindow()
    if (process.env.MADAR_SMOKE === '1' && mainWindow) {
      mainWindow.webContents.once('did-finish-load', async () => {
        try {
          const result = await mainWindow!.webContents.executeJavaScript(`(async () => {
            await new Promise(r => setTimeout(r, 2500)); const setup = await fetch('/api/auth/setup-status').then(r => r.json())
            return { title: document.title, desktop: !!window.madarDesktop, needsSetup: setup.needsSetup, text: document.body.innerText.slice(0, 200) }
          })()`)
          console.log('MADAR_SMOKE_RESULT ' + JSON.stringify(result))
        } catch (error) {
          console.error('MADAR_SMOKE_ERROR', error)
          process.exitCode = 1
        } finally {
          app.quit()
        }
      })
    }
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow()
    })
  })

  app.on('before-quit', () => {
    if (quitting) return
    quitting = true
    autoBackup('on-close')
    try { sqliteHandle?.checkpoint() } catch { /* ignore */ }
    closeDatabaseFn?.()
    httpServer?.close()
  })

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit()
  })
}
