/**
 * Curated photography catalogue.
 *
 * The academy's visual identity combines real human moments (learning, teaching,
 * collaborating, celebrating) with digital / AI imagery. All assets are free
 * hosted photographs (Unsplash) — no paid service, no API key, no upload
 * storage required. Every consumer renders them through <SmartImage>, which
 * keeps a designed digital-art layer underneath, so a slow or unavailable
 * photograph never leaves a broken image or an unreadable page.
 */

const UNSPLASH = 'https://images.unsplash.com'

/** Build a responsive, cropped Unsplash URL. */
export function photo(id, width = 1200, quality = 72) {
  return `${UNSPLASH}/${id}?auto=format&fit=crop&w=${width}&q=${quality}`
}

export const PHOTOS = {
  /* ---- human: learning, teaching, community, achievement ---- */
  students: 'photo-1523240795612-9a054b0db644',
  collaboration: 'photo-1522071820081-009f0129c71c',
  classroom: 'photo-1509062522246-3755977927d7',
  lecture: 'photo-1524178232363-1fb2b075b655',
  graduation: 'photo-1523050854058-8df90110c9f1',
  workshop: 'photo-1522202176988-66273c2fd55f',
  conference: 'photo-1540575467063-178a50c2df87',
  mentor: 'photo-1531482615713-2afd69097998',
  teacher: 'photo-1573497019940-1c28c88b4f3e',
  womenInTech: 'photo-1573164713988-8665fc963095',
  learners: 'photo-1543269865-cbf427effbad',
  meeting: 'photo-1454165804606-c3d57bc86b40',
  library: 'photo-1521587760476-6c12a4b040da',
  celebration: 'photo-1533174072545-7a4b6ad7a6c3',

  /* ---- digital: code, AI, networks, security, data ---- */
  code: 'photo-1498050108023-c5249f4df085',
  codeDesk: 'photo-1461749280684-dccba630e2f6',
  laptopDesks: 'photo-1517245386807-bb43f82c33c4',
  circuit: 'photo-1518770660439-4636190af475',
  network: 'photo-1451187580459-43490279c0fa',
  cyber: 'photo-1550751827-4bd374c3f58b',
  aiAbstract: 'photo-1620712943543-bcc4688e7485',
  aiChip: 'photo-1677442136019-21780ecad995',
  analytics: 'photo-1551288049-bebda4e38f71',
  servers: 'photo-1558494949-ef010cbdcc31'
}

/** Convenience: `img('classroom', 900)` → ready-to-use URL. */
export function img(name, width = 1200) {
  const id = PHOTOS[name]
  return id ? photo(id, width) : null
}

/**
 * Department / course imagery — mapped by department slug and, for courses,
 * by keyword in the title so every existing course inherits a fitting image
 * without any database change.
 */
const DEPARTMENT_IMAGES = {
  'cybersecurity-ethical-hacking': 'cyber',
  'artificial-intelligence-machine-learning': 'aiAbstract',
  'software-application-development': 'code',
  'networking-cloud-computing': 'network',
  'data-science-analytics': 'analytics',
  'digital-design-creative-technology': 'design',
  'digital-business-professional-skills': 'meeting',
  'computer-fundamentals': 'laptopDesks',
  'ai-creation-studio': 'aiChip'
}

const KEYWORD_IMAGES = [
  [/security|cyber|hack|penetration|malware|forensic|threat|incident/i, 'cyber'],
  [/network|cloud|server|linux|windows|aws|azure/i, 'network'],
  [/machine learning|deep learning|artificial intelligence|generative|prompt|chatbot|ai /i, 'aiAbstract'],
  [/data|sql|excel|statistic|analytic|business intelligence/i, 'analytics'],
  [/design|ui|ux|illustration|branding|animation|video|graphic/i, 'design'],
  [/marketing|e-?commerce|business|entrepreneur|project manage|freelanc|communication/i, 'meeting'],
  [/hardware|maintenance|troubleshoot|operating system|office|computer/i, 'laptopDesks'],
  [/python|javascript|html|css|programming|web|mobile|api|database|git|software/i, 'code']
]

export function departmentImage(slug, width = 1200) {
  return img(DEPARTMENT_IMAGES[slug] || 'classroom', width)
}

export function courseImage(course, width = 1000) {
  const title = `${course?.title || ''} ${course?.department?.title || ''}`
  for (const [pattern, name] of KEYWORD_IMAGES) {
    if (pattern.test(title)) return img(name, width)
  }
  if (course?.department?.slug) return departmentImage(course.department.slug, width)
  return img('workshop', width)
}

/** Hero imagery per major route — powers the ambient backdrop everywhere. */
export const ROUTE_BACKDROPS = [
  { match: /^\/$/, image: 'students' },
  { match: /^\/departments/, image: 'library' },
  { match: /^\/courses/, image: 'lecture' },
  { match: /^\/community|^\/events/, image: 'conference' },
  { match: /^\/dashboard/, image: 'collaboration' },
  { match: /^\/ai-teacher/, image: 'aiAbstract' },
  { match: /^\/labs/, image: 'codeDesk' },
  { match: /^\/studio/, image: 'aiChip' },
  { match: /^\/certificates|^\/verify/, image: 'graduation' },
  { match: /^\/profile/, image: 'teacher' },
  { match: /^\/admin/, image: 'servers' },
  { match: /^\/instructor/, image: 'mentor' },
  { match: /^\/login|^\/register/, image: 'womenInTech' }
]

export function routeBackdrop(pathname) {
  const found = ROUTE_BACKDROPS.find((entry) => entry.match.test(pathname || '/'))
  return img(found?.image || 'collaboration', 1600)
}
