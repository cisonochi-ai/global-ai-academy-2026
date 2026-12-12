/**
 * Per-course robot identity.
 *
 * Every course gets its own named robot teacher with its own accent colour, so
 * a student in Cybersecurity and a student in Catering meet different teachers.
 * The subject key matches server/robot.js detectSubject().
 */

const IDENTITIES = {
  cyber: { name: 'Sentinel', accent: '#7c5cff', tagline: 'Defensive security coach' },
  network: { name: 'Nimbus', accent: '#38bdf8', tagline: 'Networks & cloud guide' },
  ai: { name: 'Nova', accent: '#a855f7', tagline: 'Artificial intelligence tutor' },
  code: { name: 'Byte', accent: '#35cda3', tagline: 'Programming partner' },
  data: { name: 'Ada', accent: '#22d3ee', tagline: 'Data analysis tutor' },
  design: { name: 'Pixel', accent: '#f472b6', tagline: 'Design studio mentor' },
  business: { name: 'Ledger', accent: '#d8b567', tagline: 'Business skills coach' },
  fundamentals: { name: 'Circuit', accent: '#60a5fa', tagline: 'Computer basics guide' },
  math: { name: 'Tally', accent: '#fbbf24', tagline: 'Mathematics tutor' },
  language: { name: 'Lingo', accent: '#f87171', tagline: 'Language coach' },
  catering: { name: 'Sizzle', accent: '#fb923c', tagline: 'Catering demonstrator' },
  generic: { name: 'Athena', accent: '#35cda3', tagline: 'Your personal teacher' }
}

const RULES = [
  { subject: 'catering', match: /cater|food|kitchen|culinary|bak(?:e|ing)|chef|recipe|hospitality/i },
  { subject: 'math', match: /math|algebra|geometry|calculus|arithmetic|numeracy|fraction/i },
  { subject: 'language', match: /english|grammar|writing|literacy|language skill|composition/i },
  { subject: 'cyber', match: /cyber|security|hack|forensic|malware|penetration|phishing|vulnerab/i },
  { subject: 'network', match: /network|cloud|aws|azure|linux|server|subnet|router/i },
  { subject: 'ai', match: /artificial intelligence|machine learning|deep learning|prompt|generative|neural/i },
  { subject: 'code', match: /program|javascript|python|html|css|\bweb\b|software|database|\bapi\b|\bgit\b/i },
  { subject: 'data', match: /\bdata\b|excel|\bsql\b|analytic|visualis|visualiz|business intelligence/i },
  { subject: 'design', match: /design|illustration|brand|video|animation|\bui\b|\bux\b|graphic/i },
  { subject: 'business', match: /business|marketing|commerce|entrepreneur|project management|freelanc/i },
  { subject: 'fundamentals', match: /hardware|operating system|microsoft office|digital literacy|maintenance|troubleshoot|computer fundamentals/i }
]

export function detectSubject({ courseTitle = '', departmentTitle = '', departmentSlug = '', summary = '' } = {}) {
  const haystack = `${courseTitle} ${departmentTitle} ${departmentSlug} ${summary}`
  for (const rule of RULES) {
    if (rule.match.test(haystack)) return rule.subject
  }
  return 'generic'
}

export function robotIdentity({ courseTitle, departmentTitle, departmentSlug, summary } = {}) {
  const subject = detectSubject({ courseTitle, departmentTitle, departmentSlug, summary })
  const identity = IDENTITIES[subject] || IDENTITIES.generic
  return { subject, ...identity }
}

export function robotGreeting(identity, lessonTitle) {
  const where = lessonTitle ? `“${lessonTitle}”` : 'this course'
  return `Hello, I'm ${identity.name}, your ${identity.tagline.toLowerCase()} for ${where}. I can explain any paragraph, show you how something is done step by step, set you practice and check your answers. Ask me anything, or tap “Show me how”.`
}
