import { existsSync } from 'node:fs'
import type { Server } from 'node:http'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import cors from 'cors'
import express, { type ErrorRequestHandler, type Express } from 'express'
import helmet from 'helmet'
import { authRouter } from './routes/auth.js'
import { healthRouter } from './routes/health.js'
import { resourcesRouter } from './routes/resources.js'

export function createApp(): Express {
  const app = express()
  const allowedOrigins = (process.env.CLIENT_ORIGIN ?? 'http://localhost:5173').split(',').map((s) => s.trim()).filter(Boolean)
  // Desktop mode serves the UI from this same loopback origin; allow it dynamically.
  const isLoopback = (origin: string) => /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(origin)
  app.disable('x-powered-by')
  app.use(helmet({ contentSecurityPolicy: false }))
  app.use(cors({
    origin: (origin, cb) => {
      if (!origin || allowedOrigins.includes(origin) || (process.env.DB_DRIVER === 'sqlite' && isLoopback(origin))) cb(null, true)
      else cb(new Error('CORS'))
    },
    credentials: true,
  }))
  app.use(express.json({ limit: '1mb' }))
  app.get('/api', (_req, res) => { res.json({ name: 'Madar API', version: '3.0.0', driver: process.env.DB_DRIVER ?? 'mysql' }) })
  app.use('/api/health', healthRouter)
  app.use('/api/auth', authRouter)
  app.use('/api', resourcesRouter)
  app.use('/api', (_req, res) => { res.status(404).json({ error: 'المسار غير موجود.' }) })

  const staticDir = process.env.STATIC_DIR ?? path.resolve(process.cwd(), 'public')
  if (existsSync(path.join(staticDir, 'index.html'))) {
    app.use(express.static(staticDir, { index: false, maxAge: '1h' }))
    app.get(/^(?!\/api\/).*/, (_req, res) => { res.sendFile(path.join(staticDir, 'index.html')) })
  }
  const errorHandler: ErrorRequestHandler = (error, _req, res, next) => {
    void next
    const code = (error as { code?: string })?.code
    if (code === 'ER_DUP_ENTRY') { res.status(409).json({ error: 'يوجد سجل بنفس القيمة الفريدة (مثل البريد أو الرقم).' }); return }
    if (code === 'ER_NO_REFERENCED_ROW_2' || code === 'ER_ROW_IS_REFERENCED_2') { res.status(409).json({ error: 'العملية مرتبطة بسجلات أخرى ولا يمكن إتمامها الآن.' }); return }
    if (code && (code.startsWith('ER_') || ['ECONNREFUSED', 'ENOTFOUND', 'ETIMEDOUT', 'PROTOCOL_CONNECTION_LOST'].includes(code))) {
      res.status(503).json({ error: 'تعذر الاتصال بقاعدة البيانات. تحقق من إعدادات قاعدة البيانات ثم أعد المحاولة.' }); return
    }
    console.error(error)
    res.status(500).json({ error: 'حدث خطأ داخلي في الخادم.' })
  }
  app.use(errorHandler)
  return app
}

export interface RunningServer { server: Server; port: number; url: string }

export function startServer(port = Number(process.env.PORT ?? 4000), host = process.env.HOST ?? '0.0.0.0'): Promise<RunningServer> {
  const app = createApp()
  return new Promise((resolve, reject) => {
    const server = app.listen(port, host, () => {
      const address = server.address()
      const actualPort = typeof address === 'object' && address ? address.port : port
      resolve({ server, port: actualPort, url: `http://127.0.0.1:${actualPort}` })
    })
    server.once('error', reject)
  })
}

const isMain = process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href
if (isMain) {
  // Standalone server mode (Docker / local server). Desktop mode imports startServer().
  await import('dotenv/config').catch(() => undefined)
  const { url } = await startServer()
  console.log(`Madar listening on ${url}`)
}
