import { Router } from 'express'
import { verifyDatabaseConnection } from '../config/database.js'

export const healthRouter = Router()

healthRouter.get('/', async (_request, response) => {
  try {
    await verifyDatabaseConnection()
    response.json({ status: 'ok', database: 'connected', driver: process.env.DB_DRIVER ?? 'mysql' })
  } catch {
    response.status(503).json({
      status: 'error',
      database: 'disconnected',
      message: 'The API is running, but it cannot connect to the database.',
    })
  }
})
