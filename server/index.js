/**
 * Global Digital School — AI Technology & Professional Academy
 * Single Node server: JSON API + built React client on the same origin.
 */
import fs from 'node:fs'
import path from 'node:path'
import express from 'express'
import { closeDb, initDb, nowIso, ROOT } from './db.js'
import { seedDatabase } from './seed.js'
import publicRouter from './routes/public.js'
import communityRouter, { ensureCommunity } from './community.js'
import studentRouter from './routes/student.js'
import aiRouter from './routes/ai.js'
import robotRouter from './routes/robot.js'
import labsRouter from './routes/labs.js'
import studioRouter from './routes/studio.js'
import { adminRouter, instructorRouter } from './routes/admin.js'
import storageRouter from './routes/storage.js'
import { initStorage, afterSeed, shutdownStorage } from './storage/engine.js'

const app = express()
const PORT = Number(process.env.PORT) || 3000
const HOST = '0.0.0.0'
const DIST = path.join(ROOT, 'dist')

app.disable('x-powered-by')
app.set('trust proxy', 1)

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
  res.setHeader('X-Frame-Options', 'SAMEORIGIN')
  res.setHeader('Permissions-Policy', 'camera=(), geolocation=(), microphone=(self)')
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin')
  next()
})

app.use(express.json({ limit: '1mb' }))
app.use(express.urlencoded({ extended: false, limit: '200kb' }))

// --- API --------------------------------------------------------------------
app.get('/api/health', (req, res) => {
  res.json({ ok: true, service: 'global-digital-school-academy', time: nowIso() })
})

app.use('/api/public', publicRouter)
app.use('/api', communityRouter)
app.use('/api', studentRouter)
app.use('/api/ai', aiRouter)
app.use('/api/robot', robotRouter)
app.use('/api/labs', labsRouter)
app.use('/api/studio', studioRouter)
app.use('/api/admin', adminRouter)
app.use('/api/instructor', instructorRouter)
app.use('/api/storage', storageRouter)

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'not_found' })
})

// --- Static client ----------------------------------------------------------
if (fs.existsSync(DIST)) {
  app.use(
    express.static(DIST, {
      index: false,
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('.webmanifest')) {
          res.setHeader('Content-Type', 'application/manifest+json')
          res.setHeader('Cache-Control', 'no-cache')
        } else if (filePath.endsWith('sw.js')) {
          // The worker must always be revalidated so updates roll out promptly.
          res.setHeader('Cache-Control', 'no-cache')
        } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable')
        } else {
          res.setHeader('Cache-Control', 'no-cache')
        }
      }
    })
  )
  app.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next()
    res.setHeader('Cache-Control', 'no-cache')
    res.sendFile(path.join(DIST, 'index.html'))
  })
} else {
  app.get('/', (req, res) => {
    res
      .status(503)
      .type('text/plain')
      .send('Client bundle not built yet. Run "npm run build" and restart the server.')
  })
}

app.use((error, req, res, _next) => {
  const status = error.status || 500
  if (status >= 500) console.error('[error]', req.method, req.originalUrl, error)
  res.status(status).json({
    error: status >= 500 ? 'server_error' : 'request_error',
    message: status >= 500 ? undefined : String(error.message || '').slice(0, 300)
  })
})

async function start() {
  await initDb()
  const storage = await initStorage()
  if (storage.durable) {
    console.log('[storage] durable mode:', storage.mode, storage.hydrated?.source ? `(restored from ${storage.hydrated.source})` : '')
  } else {
    console.log('[storage] local only — connect Supabase to make academy data permanent (see README)')
  }
  const result = await seedDatabase()
  if (result.seeded) await afterSeed().catch((error) => console.error('[storage] post-seed save failed:', error.message))
  const community = ensureCommunity()
  if (community.seeded) {
    console.log('[seed] community programme created:', community.events, 'gatherings')
  }
  if (result.seeded) {
    console.log('[seed] academy curriculum created:', JSON.stringify({ departments: result.departments, courses: result.courses, lessons: result.lessons, questions: result.questions }))
    console.log('[seed] administrator account:', result.admin.email)
    console.log('[seed] instructor account:', result.instructor.email)
  }

  const server = app.listen(PORT, HOST, () => {
    console.log(`[server] Global Digital School academy listening on http://${HOST}:${PORT}`)
  })

  const shutdown = (signal) => {
    console.log(`[server] ${signal} received, shutting down`)
    server.close(async () => {
      await shutdownStorage().catch(() => {})
      closeDb()
      process.exit(0)
    })
    setTimeout(async () => {
      await shutdownStorage().catch(() => {})
      closeDb()
      process.exit(0)
    }, 6000).unref()
  }
  process.on('SIGTERM', () => shutdown('SIGTERM'))
  process.on('SIGINT', () => shutdown('SIGINT'))
}

start().catch((error) => {
  console.error('[server] failed to start:', error)
  process.exit(1)
})
