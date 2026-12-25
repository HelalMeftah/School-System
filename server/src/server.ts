import 'dotenv/config'
import cors from 'cors'
import express, { type ErrorRequestHandler } from 'express'
import helmet from 'helmet'
import { healthRouter } from './routes/health.js'
import { studentsRouter } from './routes/students.js'

const app = express()
const port = Number(process.env.PORT ?? 4000)
const allowedOrigin = process.env.CLIENT_ORIGIN ?? 'http://localhost:5173'

app.use(helmet())
app.use(cors({ origin: allowedOrigin }))
app.use(express.json({ limit: '1mb' }))

app.get('/api', (_request, response) => {
  response.json({ name: 'Madar API', version: '1.0.0' })
})
app.use('/api/health', healthRouter)
app.use('/api/students', studentsRouter)

const errorHandler: ErrorRequestHandler = (error: unknown, _request, response, next) => {
  void next
  const message = error instanceof Error ? error.message : 'Unexpected server error'
  if (message.includes('ER_DUP_ENTRY')) {
    response.status(409).json({ error: 'A record with the same unique value already exists.' })
    return
  }
  response.status(500).json({ error: 'Internal server error' })
}
app.use(errorHandler)

app.listen(port, '0.0.0.0', () => {
  console.log(`Madar API listening on http://localhost:${port}`)
})
