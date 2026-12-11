import { Router } from 'express'
import { all, get, logEvent, nowIso, parseJson, run } from '../db.js'
import { attachUser, requireAuth } from '../auth.js'
import { callAI, aiStatus } from '../ai.js'
import { badRequest, notFound, rateLimit } from '../util.js'

const router = Router()
router.use(attachUser)

const PROJECT_TYPES = [
  { id: 'website', title: 'Website', description: 'A multi-page or single-page website for a person, business or course.' },
  { id: 'application', title: 'Application', description: 'An interactive web application with data and user accounts.' },
  { id: 'shop', title: 'Online shop', description: 'A storefront with products, cart and checkout planning.' },
  { id: 'logo', title: 'Logo & identity', description: 'A brand mark, palette and typography direction.' },
  { id: 'assistant', title: 'AI assistant', description: 'A scoped assistant with instructions, tools and guardrails.' },
  { id: 'document', title: 'Digital document', description: 'A structured document, report or learning resource.' },
  { id: 'education', title: 'Educational project', description: 'A lesson, course outline or classroom resource.' }
]

function slugTitle(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
}

function detectType(prompt) {
  const text = String(prompt || '').toLowerCase()
  if (/shop|store|e-?commerce|sell|cart|product/.test(text)) return 'shop'
  if (/logo|brand|identity|palette/.test(text)) return 'logo'
  if (/assistant|chatbot|agent|bot/.test(text)) return 'assistant'
  if (/document|report|proposal|documentation/.test(text)) return 'document'
  if (/course|lesson|curriculum|class|teaching/.test(text)) return 'education'
  if (/app|application|dashboard|platform|system|portal/.test(text)) return 'application'
  return 'website'
}

/**
 * Deterministic project plan. This is real planning output built from the
 * student's own words — it is never presented as an AI answer. When an AI
 * model is connected, the student can additionally request an AI review.
 */
function buildPlan({ type, prompt, audience }) {
  const words = slugTitle(prompt)
  const focus = words.slice(0, 6).join(' ') || 'digital project'
  const audienceText = audience ? `Primary audience: ${audience}.` : 'Primary audience: define this before writing any content.'

  const stacks = {
    website: ['HTML + CSS (semantic, responsive)', 'A little JavaScript for interaction', 'Static hosting (free tier)'],
    application: ['React for the interface', 'A Node.js API', 'PostgreSQL or SQLite for data', 'Session-based authentication'],
    shop: ['Product catalogue with categories', 'Cart and order flow', 'Payment provider integration (administrator decision)', 'Order confirmation email'],
    logo: ['Two or three directions before refining one', 'SVG master files', 'Colour palette with contrast checks', 'Type pairing with licence notes'],
    assistant: ['System instructions that define scope', 'Clear refusal rules for out-of-scope requests', 'A server-side model integration (key never in the browser)', 'A feedback loop to improve instructions'],
    document: ['Outline approved before writing', 'One idea per section', 'Consistent terminology', 'Review checklist before delivery'],
    education: ['Learning objectives first', 'Lessons of 20–40 minutes', 'Practice after each lesson', 'Assessment that matches the objectives']
  }

  const stepSets = {
    website: [
      ['Define the goal', 'One sentence: who the site is for and the single action you want a visitor to take.'],
      ['Collect content', 'Real headings, real text and real images. Placeholder content hides design problems.'],
      ['Sketch the structure', 'List the pages and what each one must contain.'],
      ['Build the shell', 'Semantic HTML and a mobile-first layout before any decoration.'],
      ['Style and test', 'Check contrast, keyboard navigation and a 390px viewport.'],
      ['Publish and measure', 'Deploy, then check the visitor path end to end.']
    ],
    application: [
      ['Define the single core workflow', 'Write the one user journey the app must complete before anything else.'],
      ['Model the data', 'Tables, relationships and who is allowed to read each row.'],
      ['Build the API first', 'Endpoints with validation and authentication, tested before the UI.'],
      ['Build the interface', 'One screen per workflow step, with loading and error states.'],
      ['Add permissions', 'Students must never be able to read another student’s private data.'],
      ['Test and deploy', 'Run the workflow as a real user, fix what breaks, then publish.']
    ],
    shop: [
      ['Define products', 'Categories, variants, prices, stock and shipping rules.'],
      ['Plan the checkout', 'Cart, delivery address, payment step and confirmation.'],
      ['Choose a payment provider', 'This is an administrator decision; the platform does not activate payments automatically.'],
      ['Write policies', 'Returns, privacy and delivery times are required before launch.'],
      ['Build the catalogue', 'Search, filters and clear product pages.'],
      ['Test a full order', 'Place a real test order and confirm the email arrives.']
    ],
    logo: [
      ['Write a one-paragraph brief', 'What the organisation does, for whom, and the feeling the mark should create.'],
      ['Collect references', 'Note what you like and why, never to copy directly.'],
      ['Sketch on paper', 'Twenty fast ideas, no polish.'],
      ['Refine three directions', 'One simple mark, one wordmark, one combined lockup.'],
      ['Test at small sizes', 'Favicon size, one colour, dark and light backgrounds.'],
      ['Deliver files', 'SVG master, PNG exports, palette and type licence notes.']
    ],
    assistant: [
      ['Define scope', 'What the assistant will and will not answer, in writing.'],
      ['Write the system instructions', 'Role, tone, language, limits and refusal rules.'],
      ['Design the conversation', 'Opening message, example questions and escalation path.'],
      ['Connect the model on the server', 'Never expose an API key in the browser.'],
      ['Evaluate with real questions', 'Keep a test set of twenty questions and record pass or fail.'],
      ['Publish with a disclaimer', 'Users must know they are talking to an assistant, not a person.']
    ],
    document: [
      ['Agree the outline', 'Sections and one sentence of intent each.'],
      ['Gather sources', 'Only cite sources you have actually read.'],
      ['Draft one section at a time', 'One idea per paragraph.'],
      ['Review for clarity', 'Remove every sentence that does not add information.'],
      ['Check facts and permissions', 'Confirm names, dates, figures and image licences.'],
      ['Format and deliver', 'Consistent headings, page numbers, accessible contrast.']
    ],
    education: [
      ['Write learning objectives', 'What the student can do afterwards, measurable.'],
      ['Break into lessons', 'Twenty to forty minutes each, one concept per lesson.'],
      ['Add practice', 'Every lesson ends with something the student produces.'],
      ['Write the assessment', 'Questions must match the objectives, not the anecdotes.'],
      ['Pilot with one learner', 'Watch where they get stuck and fix that lesson.'],
      ['Publish and iterate', 'Collect feedback and revise.']
    ]
  }

  const components = {
    website: ['Home', 'About', 'Contact form', 'Privacy notice'],
    application: ['Authentication', 'Main workflow screen', 'Data model', 'Admin view'],
    shop: ['Catalogue', 'Product page', 'Cart', 'Checkout', 'Order emails'],
    logo: ['Primary mark', 'Wordmark', 'Palette', 'Type system'],
    assistant: ['Instructions', 'Model integration', 'Evaluation set', 'Disclaimer'],
    document: ['Title page', 'Body sections', 'Appendix', 'Revision history'],
    shop2: [],
    education: ['Syllabus', 'Lessons', 'Exercises', 'Assessment']
  }

  return {
    type,
    focus,
    summary: `A ${PROJECT_TYPES.find((item) => item.id === type)?.title.toLowerCase() || 'digital project'} focused on ${focus}. ${audienceText}`,
    stack: stacks[type] || stacks.website,
    steps: (stepSets[type] || stepSets.website).map(([title, detail], index) => ({
      position: index + 1,
      title,
      detail,
      deliverable: index === 0 ? 'A written brief of one page' : `A completed ${title.toLowerCase()} artefact`
    })),
    components: components[type] || components.website,
    limits: [
      'This studio plans and guides your project; it does not build or deploy the project for you.',
      'The academy never performs actions on third-party systems on your behalf.',
      'Anything involving money, personal data or published content needs your own review before launch.'
    ],
    nextAction: `Start with step 1: ${(stepSets[type] || stepSets.website)[0][0]}. Write your answer in the project notes, then ask your AI teacher to review it.`
  }
}

function mapProject(row) {
  return {
    id: row.id,
    title: row.title,
    prompt: row.prompt,
    courseId: row.course_id,
    status: row.status,
    plan: parseJson(row.plan, null),
    createdAt: row.created_at,
    updatedAt: row.updated_at
  }
}

router.get('/types', (req, res) => {
  res.json({ types: PROJECT_TYPES })
})

router.get('/projects', requireAuth, (req, res) => {
  const rows = all('SELECT * FROM projects WHERE user_id = ? ORDER BY id DESC', [req.user.id])
  res.json({ projects: rows.map(mapProject) })
})

router.post('/projects', requireAuth, async (req, res) => {
  const limit = rateLimit(`studio:${req.user.id}`, 20, 60_000)
  if (!limit.allowed) return res.status(429).json({ error: 'too_many_requests' })
  const title = String(req.body?.title || '').trim()
  const prompt = String(req.body?.prompt || '').trim()
  if (title.length < 3) return badRequest(res, 'title_required')
  if (prompt.length < 15) return badRequest(res, 'describe_your_project')
  if (prompt.length > 4000) return badRequest(res, 'prompt_too_long')

  const type = PROJECT_TYPES.some((item) => item.id === req.body?.type) ? req.body.type : detectType(prompt)
  const audience = String(req.body?.audience || '').trim().slice(0, 200)
  const plan = buildPlan({ type, prompt, audience })

  const status = aiStatus()
  if (status.configured && req.body?.requestAiReview) {
    const messages = [
      {
        role: 'system',
        content:
          'You are a project mentor at Global Digital School. Review a student project plan. Be specific, honest about limits, and reply in the student’s language. Do not claim the school will build the project.'
      },
      {
        role: 'user',
        content: `Project title: ${title}\nDescription: ${prompt}\nAudience: ${audience || 'not stated'}\nPlanned type: ${type}\n\nGive: 3 strengths, 3 risks, and the first concrete step. Maximum 250 words.`
      }
    ]
    const review = await callAI(messages, { maxTokens: 500, temperature: 0.4 })
    plan.aiReview = review.ok
      ? { ok: true, text: review.reply, provider: review.provider, model: review.model }
      : { ok: false, error: review.error || review.reason }
  }

  const now = nowIso()
  const { lastInsertRowid } = run(
    `INSERT INTO projects (user_id, course_id, title, prompt, plan, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, 'planning', ?, ?)`,
    [req.user.id, req.body?.courseId || null, title, prompt, JSON.stringify(plan), now, now]
  )
  logEvent(req.user.id, 'studio_project_created', { type })
  res.status(201).json({ project: mapProject(get('SELECT * FROM projects WHERE id = ?', [lastInsertRowid])) })
})

router.get('/projects/:id', requireAuth, (req, res) => {
  const row = get('SELECT * FROM projects WHERE id = ?', [Number(req.params.id)])
  if (!row) return notFound(res, 'project_not_found')
  if (row.user_id !== req.user.id && req.user.role !== 'admin') return res.status(403).json({ error: 'forbidden' })
  res.json({ project: mapProject(row) })
})

router.patch('/projects/:id', requireAuth, (req, res) => {
  const row = get('SELECT * FROM projects WHERE id = ?', [Number(req.params.id)])
  if (!row) return notFound(res, 'project_not_found')
  if (row.user_id !== req.user.id) return res.status(403).json({ error: 'forbidden' })
  const statuses = ['planning', 'in_progress', 'review', 'completed']
  const status = statuses.includes(req.body?.status) ? req.body.status : row.status
  const title = req.body?.title ? String(req.body.title).trim().slice(0, 160) : row.title
  const plan = row.plan
  let parsed = parseJson(plan, null)
  if (req.body?.notes !== undefined && parsed) {
    parsed.notes = String(req.body.notes).slice(0, 4000)
  }
  run('UPDATE projects SET title = ?, status = ?, plan = ?, updated_at = ? WHERE id = ?', [
    title,
    status,
    parsed ? JSON.stringify(parsed) : plan,
    nowIso(),
    row.id
  ])
  res.json({ project: mapProject(get('SELECT * FROM projects WHERE id = ?', [row.id])) })
})

router.delete('/projects/:id', requireAuth, (req, res) => {
  const row = get('SELECT * FROM projects WHERE id = ?', [Number(req.params.id)])
  if (!row) return notFound(res, 'project_not_found')
  if (row.user_id !== req.user.id) return res.status(403).json({ error: 'forbidden' })
  run('DELETE FROM projects WHERE id = ?', [row.id])
  res.json({ ok: true })
})

export default router
