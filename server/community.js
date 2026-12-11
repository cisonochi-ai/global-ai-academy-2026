/**
 * Community & gatherings module.
 *
 * Powers the "gatherings and community" section of the academy: virtual student
 * meet-ups, live conferences, seminars and workshops, teacher-student
 * gatherings, graduation and award ceremonies, academic competitions and
 * cultural exchanges.
 *
 * Self-contained: it creates its own tables (idempotent) and seeds a starter
 * programme only when the table is empty, so it never duplicates rows on
 * restart. No fake student records are created — registrations come from real
 * signed-in learners only.
 */
import { Router } from 'express'
import { all, get, nowIso, parseJson, run } from './db.js'
import { attachUser, requireAuth } from './auth.js'
import { badRequest, notFound } from './util.js'

const KINDS = ['conference', 'workshop', 'seminar', 'meetup', 'ceremony', 'competition', 'cultural', 'cooking']
const MODES = ['online', 'in_person', 'hybrid']

const DDL = [
  `CREATE TABLE IF NOT EXISTS community_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    kind TEXT NOT NULL DEFAULT 'seminar',
    mode TEXT NOT NULL DEFAULT 'online',
    summary TEXT,
    description TEXT,
    host_name TEXT,
    location TEXT,
    starts_at TEXT NOT NULL,
    ends_at TEXT,
    capacity INTEGER,
    agenda TEXT,
    image TEXT,
    language TEXT DEFAULT 'en',
    is_published INTEGER NOT NULL DEFAULT 1,
    created_at TEXT
  )`,
  `CREATE TABLE IF NOT EXISTS community_registrations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    event_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    created_at TEXT,
    UNIQUE (event_id, user_id)
  )`,
  'CREATE INDEX IF NOT EXISTS idx_community_events_starts ON community_events (starts_at)',
  'CREATE INDEX IF NOT EXISTS idx_community_regs_event ON community_registrations (event_id)'
]

/** Date helper: an ISO timestamp `days` from now, at the given UTC hour. */
function at(days, hour, minutes = 0) {
  const date = new Date()
  date.setUTCDate(date.getUTCDate() + days)
  date.setUTCHours(hour, minutes, 0, 0)
  return date.toISOString()
}

const SEED_EVENTS = [
  {
    slug: 'global-ai-conference',
    title: 'Global AI & Education Conference',
    kind: 'conference',
    mode: 'online',
    summary:
      'Two days of keynotes and panels on responsible AI, generative models and the future of digital education.',
    description:
      'Our flagship academic gathering brings together learners, instructors and industry practitioners to discuss how artificial intelligence is reshaping education, work and creativity. Sessions are recorded and added to the learning library afterwards.',
    host_name: 'Global Digital School — Academic Office',
    location: 'Main auditorium + live stream',
    starts_at: at(12, 14),
    ends_at: at(13, 17),
    capacity: 500,
    language: 'en',
    agenda: [
      { time: '14:00', title: 'Opening address', detail: 'The academy year ahead' },
      { time: '14:30', title: 'Keynote: responsible AI in the classroom', detail: 'Dr. Amara Okafor' },
      { time: '16:00', title: 'Panel: skills that survive automation', detail: 'Instructors from four departments' },
      { time: '17:00', title: 'Networking rooms', detail: 'Meet learners from your department' }
    ]
  },
  {
    slug: 'cybersecurity-defence-workshop',
    title: 'Defensive Cybersecurity Workshop',
    kind: 'workshop',
    mode: 'online',
    summary: 'Hands-on incident response drill in the isolated academy cyber range. Defensive techniques only.',
    description:
      'A practical workshop in our authorised, isolated teaching environment. You will triage a simulated intrusion, write a short incident report and review the evidence with an instructor. No external systems are ever targeted.',
    host_name: 'Department of Cybersecurity',
    location: 'Academy cyber range (browser lab)',
    starts_at: at(6, 16),
    ends_at: at(6, 18),
    capacity: 60,
    language: 'en',
    agenda: [
      { time: '16:00', title: 'Scenario briefing', detail: 'Rules of engagement' },
      { time: '16:20', title: 'Triage the alert queue', detail: 'Guided lab exercise' },
      { time: '17:20', title: 'Write the incident report', detail: 'Peer review in pairs' },
      { time: '17:50', title: 'Instructor debrief', detail: 'Lessons learned' }
    ]
  },
  {
    slug: 'prompt-engineering-clinic',
    title: 'Prompt Engineering Clinic',
    kind: 'seminar',
    mode: 'online',
    summary: 'Bring a prompt that is not working and leave with a measured, reproducible improvement.',
    description:
      'A small-group clinic on writing instructions that models actually follow. We compare outputs, measure quality and rewrite prompts together.',
    host_name: 'AI & Machine Learning Department',
    location: 'Live classroom',
    starts_at: at(3, 15),
    ends_at: at(3, 16.5),
    capacity: 80,
    language: 'en',
    agenda: [
      { time: '15:00', title: 'Anatomy of a reliable prompt', detail: 'Structure, constraints, examples' },
      { time: '15:25', title: 'Live rewrites', detail: 'Volunteers share their prompts' },
      { time: '16:00', title: 'Evaluation checklist', detail: 'How to test before you ship' }
    ]
  },
  {
    slug: 'new-student-welcome-meetup',
    title: 'New Student Welcome Meet-up',
    kind: 'meetup',
    mode: 'online',
    summary: 'Meet your instructors and other new learners, and set up your first study plan.',
    description:
      'An informal welcome session for everyone who joined in the last month. We walk through the dashboard, the AI teacher and the laboratories, then open the floor for questions.',
    host_name: 'Student Success Team',
    location: 'Community room',
    starts_at: at(2, 17),
    ends_at: at(2, 18),
    capacity: null,
    language: 'en',
    agenda: [
      { time: '17:00', title: 'Tour of the academy', detail: 'Dashboard, classroom, labs' },
      { time: '17:20', title: 'Meet your AI teacher', detail: 'Live demonstration' },
      { time: '17:40', title: 'Open questions', detail: 'Ask anything' }
    ]
  },
  {
    slug: 'graduation-ceremony',
    title: 'Graduation & Certificate Ceremony',
    kind: 'ceremony',
    mode: 'hybrid',
    summary: 'Celebrating the learners who completed their professional tracks this term.',
    description:
      'A formal celebration for graduates and their families. Certificates issued through the academy verification system are presented, and graduates share short reflections on their projects.',
    host_name: 'Office of the Registrar',
    location: 'Ceremony hall + live stream',
    starts_at: at(28, 15),
    ends_at: at(28, 17),
    capacity: 300,
    language: 'en',
    agenda: [
      { time: '15:00', title: 'Procession and welcome', detail: 'Academic Office' },
      { time: '15:20', title: 'Certificate presentation', detail: 'Professional and premium tracks' },
      { time: '16:10', title: 'Graduate reflections', detail: 'Three student speakers' },
      { time: '16:45', title: 'Reception', detail: 'Families and instructors' }
    ]
  },
  {
    slug: 'student-code-competition',
    title: 'Academy Code Challenge',
    kind: 'competition',
    mode: 'online',
    summary: 'Three algorithmic problems, three hours, individual and team categories.',
    description:
      'A friendly competitive programming event judged on correctness and clarity. Solutions are reviewed publicly afterwards so everyone learns from the best approaches.',
    host_name: 'Software Development Department',
    location: 'Online judge',
    starts_at: at(18, 10),
    ends_at: at(18, 13),
    capacity: 200,
    language: 'en',
    agenda: [
      { time: '10:00', title: 'Problem release', detail: 'Individual category' },
      { time: '11:30', title: 'Team category opens', detail: 'Teams of up to three' },
      { time: '13:00', title: 'Solution review', detail: 'Judges walk through approaches' }
    ]
  },
  {
    slug: 'cultural-exchange-week',
    title: 'Cultural Exchange Week',
    kind: 'cultural',
    mode: 'online',
    summary: 'Learners present their country, language and local technology scene to the community.',
    description:
      'A week of short presentations, language practice rooms and shared stories from the five academy languages. Presenters receive a community participation badge on their profile.',
    host_name: 'Community Programmes',
    location: 'Community rooms',
    starts_at: at(9, 13),
    ends_at: at(11, 16),
    capacity: null,
    language: 'en',
    agenda: [
      { time: 'Day 1 · 13:00', title: 'Language practice rooms', detail: 'English, Italian, French, Spanish, Portuguese' },
      { time: 'Day 2 · 14:00', title: 'Learner presentations', detail: 'Five-minute country talks' },
      { time: 'Day 3 · 15:00', title: 'Shared table', detail: 'Cooking and food culture demonstrations' }
    ]
  },
  {
    slug: 'career-portfolio-clinic',
    title: 'Career & Portfolio Clinic',
    kind: 'workshop',
    mode: 'online',
    summary: 'Turn your academy projects into a portfolio employers can read in two minutes.',
    description:
      'A practical session on selecting projects, writing case studies and preparing for technical interviews, run by instructors who review portfolios professionally.',
    host_name: 'Digital Business Department',
    location: 'Live classroom',
    starts_at: at(21, 16),
    ends_at: at(21, 17.5),
    capacity: 120,
    language: 'en',
    agenda: [
      { time: '16:00', title: 'What reviewers actually read', detail: 'Portfolio structure' },
      { time: '16:30', title: 'Case study workshop', detail: 'Rewrite one project with us' },
      { time: '17:00', title: 'Mock interview questions', detail: 'Practice in breakout rooms' }
    ]
  }
]

export function ensureCommunity() {
  for (const statement of DDL) run(statement)
  const existing = get('SELECT COUNT(*) AS n FROM community_events')
  if (existing && Number(existing.n) > 0) return { seeded: false, events: Number(existing.n) }

  const now = nowIso()
  for (const event of SEED_EVENTS) {
    run(
      `INSERT INTO community_events
        (slug, title, kind, mode, summary, description, host_name, location, starts_at, ends_at, capacity, agenda, language, is_published, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
      [
        event.slug,
        event.title,
        event.kind,
        event.mode,
        event.summary,
        event.description,
        event.host_name,
        event.location,
        event.starts_at,
        event.ends_at,
        event.capacity,
        JSON.stringify(event.agenda || []),
        event.language,
        now
      ]
    )
  }
  return { seeded: true, events: SEED_EVENTS.length }
}

function mapEvent(row, userId = null) {
  if (!row) return null
  const registered = userId
    ? Boolean(get('SELECT id FROM community_registrations WHERE event_id = ? AND user_id = ?', [row.id, userId]))
    : false
  const attendees = Number(row.attendee_count || 0)
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    kind: row.kind,
    mode: row.mode,
    summary: row.summary,
    description: row.description,
    hostName: row.host_name,
    location: row.location,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    capacity: row.capacity,
    seatsLeft: row.capacity ? Math.max(0, Number(row.capacity) - attendees) : null,
    attendees,
    agenda: parseJson(row.agenda, []),
    language: row.language,
    registered,
    isPast: new Date(row.starts_at).getTime() < Date.now()
  }
}

const EVENT_FIELDS = `e.*, (SELECT COUNT(*) FROM community_registrations r WHERE r.event_id = e.id) AS attendee_count`

const router = Router()
router.use(attachUser)

router.get('/community/events', (req, res) => {
  const scope = String(req.query.scope || 'upcoming')
  const kind = String(req.query.kind || '')
  const params = []
  let where = 'e.is_published = 1'
  if (scope === 'upcoming') {
    where += ' AND datetime(e.starts_at) >= datetime(?)'
    params.push(nowIso())
  } else if (scope === 'past') {
    where += ' AND datetime(e.starts_at) < datetime(?)'
    params.push(nowIso())
  }
  if (kind && KINDS.includes(kind)) {
    where += ' AND e.kind = ?'
    params.push(kind)
  }
  const order = scope === 'past' ? 'DESC' : 'ASC'
  const rows = all(`SELECT ${EVENT_FIELDS} FROM community_events e WHERE ${where} ORDER BY e.starts_at ${order}`, params)
  res.json({
    events: rows.map((row) => mapEvent(row, req.user?.id ?? null)),
    kinds: KINDS,
    modes: MODES
  })
})

router.get('/community/my-registrations', requireAuth, (req, res) => {
  const rows = all(
    `SELECT ${EVENT_FIELDS} FROM community_events e
      JOIN community_registrations r ON r.event_id = e.id
     WHERE r.user_id = ? AND e.is_published = 1
     ORDER BY e.starts_at ASC`,
    [req.user.id]
  )
  res.json({ events: rows.map((row) => mapEvent(row, req.user.id)) })
})

router.get('/community/events/:slug', (req, res) => {
  const row = get(`SELECT ${EVENT_FIELDS} FROM community_events e WHERE e.slug = ? AND e.is_published = 1`, [
    req.params.slug
  ])
  if (!row) return notFound(res, 'event_not_found')
  res.json({ event: mapEvent(row, req.user?.id ?? null) })
})

router.post('/community/events/:id/register', requireAuth, (req, res) => {
  const eventId = Number(req.params.id)
  if (!Number.isInteger(eventId)) return badRequest(res, 'invalid_event')
  const row = get(`SELECT ${EVENT_FIELDS} FROM community_events e WHERE e.id = ? AND e.is_published = 1`, [eventId])
  if (!row) return notFound(res, 'event_not_found')
  if (new Date(row.starts_at).getTime() < Date.now()) return badRequest(res, 'event_already_started')

  const existing = get('SELECT id FROM community_registrations WHERE event_id = ? AND user_id = ?', [
    eventId,
    req.user.id
  ])
  if (existing) {
    return res.json({ event: mapEvent(row, req.user.id), message: 'already_registered' })
  }
  if (row.capacity && Number(row.attendee_count) >= Number(row.capacity)) {
    return badRequest(res, 'event_full')
  }

  run('INSERT INTO community_registrations (event_id, user_id, created_at) VALUES (?, ?, ?)', [
    eventId,
    req.user.id,
    nowIso()
  ])
  const updated = get(`SELECT ${EVENT_FIELDS} FROM community_events e WHERE e.id = ?`, [eventId])
  res.status(201).json({ event: mapEvent(updated, req.user.id), message: 'registered' })
})

router.delete('/community/events/:id/register', requireAuth, (req, res) => {
  const eventId = Number(req.params.id)
  if (!Number.isInteger(eventId)) return badRequest(res, 'invalid_event')
  run('DELETE FROM community_registrations WHERE event_id = ? AND user_id = ?', [eventId, req.user.id])
  const row = get(`SELECT ${EVENT_FIELDS} FROM community_events e WHERE e.id = ?`, [eventId])
  if (!row) return notFound(res, 'event_not_found')
  res.json({ event: mapEvent(row, req.user.id), message: 'unregistered' })
})

export default router
export { KINDS, MODES }
