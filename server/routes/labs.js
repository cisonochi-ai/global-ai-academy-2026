import { Router } from 'express'
import path from 'node:path'
import vm from 'node:vm'
import initSqlJs from 'sql.js'
import { ROOT, all, get, logEvent, nowIso, run } from '../db.js'
import { attachUser, requireAuth } from '../auth.js'
import { badRequest, rateLimit } from '../util.js'

const router = Router()
router.use(attachUser)

const LABS = [
  {
    id: 'cyber',
    title: 'Cybersecurity Lab',
    icon: 'shield',
    accent: '#14b88a',
    summary:
      'Defensive security practice in an isolated, authorised environment: password strength auditing, phishing detection and incident response decision-making.',
    exercises: [
      { id: 'password-audit', title: 'Password Security Audit', kind: 'tool', minutes: 10 },
      { id: 'phishing', title: 'Phishing Detection', kind: 'scenario', minutes: 15 },
      { id: 'incident', title: 'Incident Response Simulation', kind: 'scenario', minutes: 20 }
    ],
    safety:
      'All exercises are defensive and simulated. The platform never attacks real systems and does not provide attack tooling.'
  },
  {
    id: 'programming',
    title: 'Programming Lab',
    icon: 'code',
    accent: '#0ea5e9',
    summary:
      'Write and run JavaScript in an isolated sandbox, debug broken code, and get structured error analysis. Python exercises are available as study tasks.',
    exercises: [
      { id: 'javascript', title: 'JavaScript Sandbox', kind: 'code', minutes: 15 },
      { id: 'debug', title: 'Debug the Broken Function', kind: 'code', minutes: 15 },
      { id: 'sql', title: 'SQL Query Lab', kind: 'sql', minutes: 20 }
    ],
    safety: 'Student code runs in a restricted sandbox with a strict timeout and no access to platform data or the filesystem.'
  },
  {
    id: 'ai',
    title: 'AI Development Lab',
    icon: 'sparkles',
    accent: '#8b5cf6',
    summary:
      'Practise prompt engineering, prompt auditing and assistant design. Prompt analysis is deterministic and works with no AI provider connected.',
    exercises: [
      { id: 'prompt', title: 'Prompt Engineering Workshop', kind: 'tool', minutes: 15 },
      { id: 'assistant', title: 'Assistant Design Brief', kind: 'form', minutes: 25 }
    ],
    safety: 'No external model is called by these exercises unless the administrator has connected a provider.'
  },
  {
    id: 'networking',
    title: 'Networking Lab',
    icon: 'network',
    accent: '#f59e0b',
    summary: 'Real IPv4 subnetting maths, CIDR analysis and troubleshooting drills with instant feedback.',
    exercises: [
      { id: 'subnet', title: 'Subnet & CIDR Calculator', kind: 'tool', minutes: 15 },
      { id: 'troubleshoot', title: 'Network Troubleshooting Drill', kind: 'scenario', minutes: 15 }
    ],
    safety: 'Calculations run locally on the server; no network scanning or external probing is possible.'
  },
  {
    id: 'web',
    title: 'Web Development Lab',
    icon: 'browser',
    accent: '#ec4899',
    summary: 'Build real HTML, CSS and JavaScript pages with a live preview in an isolated frame, plus a checklist review of your markup.',
    exercises: [
      { id: 'page-builder', title: 'Live Page Builder', kind: 'web', minutes: 25 },
      { id: 'accessibility', title: 'Accessibility Review', kind: 'tool', minutes: 15 }
    ],
    safety: 'Preview runs in a sandboxed frame without access to the academy session or data.'
  }
]

const COMMON_PASSWORDS = [
  'password', 'password1', 'password123', '123456', '123456789', '12345678', 'qwerty', 'qwerty123', 'abc123',
  'letmein', 'welcome', 'monkey', 'dragon', 'iloveyou', 'admin', 'admin123', 'root', 'toor', 'test1234',
  'football', 'baseball', 'sunshine', 'princess', 'superman', 'trustno1', 'master', 'shadow', 'michael',
  'login', 'passw0rd', 'p@ssw0rd', 'qwertyuiop', '1q2w3e4r', 'zaq12wsx', 'starwars', 'freedom', 'whatever'
]

const KEYBOARD_RUNS = ['qwerty', 'asdf', 'zxcv', '1234', '0987', 'qazwsx', '1qaz', 'zaq1', 'poiu', 'lkjh']

function analysePassword(password) {
  const value = String(password || '')
  const lower = /[a-z]/.test(value)
  const upper = /[A-Z]/.test(value)
  const digits = /[0-9]/.test(value)
  const symbols = /[^A-Za-z0-9]/.test(value)
  const spaces = /\s/.test(value)

  let charset = 0
  if (lower) charset += 26
  if (upper) charset += 26
  if (digits) charset += 10
  if (symbols) charset += 33
  if (spaces) charset += 1

  const length = value.length
  const rawEntropy = charset > 0 ? length * Math.log2(charset) : 0
  const lowered = value.toLowerCase()

  const findings = []
  let penalty = 0
  const isCommon = COMMON_PASSWORDS.some((common) => lowered === common || lowered.startsWith(common) && length <= common.length + 2)
  if (isCommon) {
    penalty += 45
    findings.push({ severity: 'critical', message: 'This is a well-known leaked or default password.' })
  }
  if (length < 8) {
    penalty += 30
    findings.push({ severity: 'critical', message: 'Shorter than 8 characters. Modern guidance recommends 12 or more.' })
  } else if (length < 12) {
    penalty += 12
    findings.push({ severity: 'warning', message: 'Under 12 characters. Length is the strongest single defence.' })
  }
  if (!upper) findings.push({ severity: 'info', message: 'No uppercase letters — mix character types for extra margin.' })
  if (!digits) findings.push({ severity: 'info', message: 'No digits. Consider adding numbers or, better, more length.' })
  if (!symbols) findings.push({ severity: 'info', message: 'No symbols. A passphrase of several words is often stronger and easier to remember.' })
  if (/(.)\1{2,}/.test(value)) {
    penalty += 10
    findings.push({ severity: 'warning', message: 'Repeated characters detected (for example "aaa").' })
  }
  if (KEYBOARD_RUNS.some((run) => lowered.includes(run))) {
    penalty += 15
    findings.push({ severity: 'warning', message: 'Contains a keyboard sequence such as "qwerty" or "1234".' })
  }
  if (/(19|20)\d{2}/.test(value)) {
    penalty += 8
    findings.push({ severity: 'warning', message: 'Contains what looks like a year — easy to guess from public profiles.' })
  }
  if (/\b(19|20)\d{2}[-_/.]?\d{1,2}[-_/.]?\d{1,2}\b/.test(value)) {
    penalty += 10
    findings.push({ severity: 'warning', message: 'Contains a date pattern — birthdays are among the first guesses.' })
  }
  const words = lowered.split(/[^a-z]+/).filter(Boolean)
  if (words.length >= 3 && length >= 16) {
    findings.push({ severity: 'good', message: 'Looks like a multi-word passphrase — excellent for memorability and strength.' })
  }

  const entropy = Math.max(0, Math.round((rawEntropy - penalty) * 10) / 10)
  // Offline attack against a fast hash at 10^10 guesses/second.
  const guesses = Math.pow(2, Math.max(entropy, 1)) / 2
  const seconds = guesses / 1e10
  const crackTime = humaniseSeconds(seconds)

  let score = Math.round(Math.min(100, (entropy / 90) * 100))
  if (isCommon) score = Math.min(score, 15)
  if (length < 8) score = Math.min(score, 25)

  const verdict = score >= 80 ? 'strong' : score >= 55 ? 'fair' : score >= 30 ? 'weak' : 'very_weak'
  const checks = [
    { id: 'length12', passed: length >= 12, label: 'At least 12 characters' },
    { id: 'length16', passed: length >= 16, label: '16+ characters (recommended)' },
    { id: 'mixed', passed: upper && lower, label: 'Mixed upper and lower case' },
    { id: 'digit', passed: digits, label: 'Contains a digit' },
    { id: 'symbol', passed: symbols, label: 'Contains a symbol' },
    { id: 'not_common', passed: !isCommon, label: 'Not a known leaked password' },
    { id: 'no_sequences', passed: !KEYBOARD_RUNS.some((run) => lowered.includes(run)), label: 'No keyboard sequences' },
    { id: 'no_repeats', passed: !/(.)\1{2,}/.test(value), label: 'No long repeated runs' }
  ]

  return {
    length,
    charsetSize: charset,
    entropyBits: entropy,
    score,
    verdict,
    estimatedCrackTime: crackTime,
    checks,
    findings,
    advice: [
      'Use a password manager and give every account a unique password.',
      'Prefer a long passphrase of 4–5 unrelated words.',
      'Turn on multi-factor authentication wherever it is offered.',
      'Never reuse your academy password on other websites.'
    ],
    privacy:
      'Your password is analysed in memory and never stored, logged or transmitted anywhere else.'
  }
}

function humaniseSeconds(seconds) {
  if (seconds < 1) return 'less than a second'
  const units = [
    ['century', 3.156e9],
    ['year', 3.156e7],
    ['month', 2.63e6],
    ['day', 86400],
    ['hour', 3600],
    ['minute', 60],
    ['second', 1]
  ]
  for (const [name, size] of units) {
    if (seconds >= size) {
      const value = seconds / size
      if (value >= 1e6 && name === 'century') return 'millions of centuries'
      const rounded = value >= 10 ? Math.round(value) : Math.round(value * 10) / 10
      return `${rounded} ${name}${rounded === 1 ? '' : 's'}`
    }
  }
  return 'less than a second'
}

router.get('/', (req, res) => {
  res.json({ labs: LABS })
})

router.post('/password-audit', (req, res) => {
  const limit = rateLimit(`lab-pw:${req.user?.id || req.ip}`, 40, 60_000)
  if (!limit.allowed) return res.status(429).json({ error: 'too_many_requests' })
  const password = String(req.body?.password || '')
  if (!password) return badRequest(res, 'password_required')
  if (password.length > 256) return badRequest(res, 'password_too_long')
  const analysis = analysePassword(password)
  if (req.user) {
    run('INSERT INTO lab_submissions (user_id, lab, exercise, answer, score, feedback, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)', [
      req.user.id,
      'cyber',
      'password-audit',
      null,
      analysis.score,
      JSON.stringify({ verdict: analysis.verdict, entropyBits: analysis.entropyBits }),
      nowIso()
    ])
    logEvent(req.user.id, 'lab_password_audit', { verdict: analysis.verdict })
  }
  res.json({ analysis })
})

function parseIpv4(address) {
  const parts = String(address).trim().split('.')
  if (parts.length !== 4) return null
  const octets = parts.map((part) => {
    if (!/^\d{1,3}$/.test(part)) return null
    const value = Number(part)
    return value >= 0 && value <= 255 ? value : null
  })
  if (octets.some((octet) => octet === null)) return null
  return ((octets[0] << 24) >>> 0) + (octets[1] << 16) + (octets[2] << 8) + octets[3]
}

const toIp = (value) => [(value >>> 24) & 255, (value >>> 16) & 255, (value >>> 8) & 255, value & 255].join('.')
const toBinary = (value) =>
  [(value >>> 24) & 255, (value >>> 16) & 255, (value >>> 8) & 255, value & 255]
    .map((octet) => octet.toString(2).padStart(8, '0'))
    .join('.')

function classifyIp(value) {
  const first = (value >>> 24) & 255
  const second = (value >>> 16) & 255
  if (first === 10) return { scope: 'private', note: 'RFC 1918 private range 10.0.0.0/8' }
  if (first === 172 && second >= 16 && second <= 31) return { scope: 'private', note: 'RFC 1918 private range 172.16.0.0/12' }
  if (first === 192 && second === 168) return { scope: 'private', note: 'RFC 1918 private range 192.168.0.0/16' }
  if (first === 127) return { scope: 'loopback', note: 'Loopback range 127.0.0.0/8' }
  if (first === 169 && second === 254) return { scope: 'link_local', note: 'Link-local (APIPA) range 169.254.0.0/16' }
  if (first >= 224 && first <= 239) return { scope: 'multicast', note: 'Multicast range 224.0.0.0/4' }
  if (first >= 240) return { scope: 'reserved', note: 'Reserved / experimental range' }
  if (first === 100 && second >= 64 && second <= 127) return { scope: 'cgnat', note: 'Carrier-grade NAT range 100.64.0.0/10' }
  return { scope: 'public', note: 'Publicly routable address space' }
}

router.post('/subnet', (req, res) => {
  const ip = String(req.body?.ip || '').trim()
  const cidr = Number(req.body?.cidr)
  if (!Number.isInteger(cidr) || cidr < 0 || cidr > 32) return badRequest(res, 'invalid_cidr')
  const address = parseIpv4(ip)
  if (address === null) return badRequest(res, 'invalid_ip')

  const mask = cidr === 0 ? 0 : (0xffffffff << (32 - cidr)) >>> 0
  const network = (address & mask) >>> 0
  const broadcast = (network | (~mask >>> 0)) >>> 0
  const totalAddresses = Math.pow(2, 32 - cidr)
  const usableHosts = cidr >= 31 ? (cidr === 32 ? 1 : 2) : totalAddresses - 2
  const firstHost = cidr >= 31 ? network : network + 1
  const lastHost = cidr >= 31 ? broadcast : broadcast - 1
  const classification = classifyIp(address)

  if (req.user) {
    logEvent(req.user.id, 'lab_subnet', { ip, cidr })
  }

  res.json({
    result: {
      ip,
      cidr,
      subnetMask: toIp(mask),
      wildcardMask: toIp(~mask >>> 0),
      networkAddress: toIp(network),
      broadcastAddress: toIp(broadcast),
      firstUsableHost: toIp(firstHost),
      lastUsableHost: toIp(lastHost),
      totalAddresses,
      usableHosts,
      cidrNotation: `${toIp(network)}/${cidr}`,
      binary: {
        ip: toBinary(address),
        mask: toBinary(mask),
        network: toBinary(network)
      },
      classification,
      notes: [
        cidr === 32 ? 'A /32 is a single host route.' : null,
        cidr === 31 ? 'A /31 is a point-to-point link with two usable addresses (RFC 3021).' : null,
        classification.scope === 'private' ? 'Private addressing requires NAT or a VPN to reach the internet.' : null,
        classification.scope === 'public' ? 'Public addresses must be allocated by a registry or your provider.' : null
      ].filter(Boolean)
    }
  })
})

const PHISHING_SCENARIOS = [
  {
    id: 'phish-1',
    from: 'security@paypa1-support.com',
    subject: 'Urgent: your account will be limited in 24 hours',
    body:
      'Dear customer, we detected unusual activity. Confirm your identity within 24 hours by signing in at http://paypa1-support.com/verify or your funds will be frozen. Reply with your password and card number if the form fails.',
    indicators: ['lookalike_domain', 'urgency', 'link_mismatch', 'credential_request', 'generic_greeting'],
    verdict: 'phishing',
    explanation:
      'The domain uses the digit 1 instead of the letter l (paypa1), it manufactures 24-hour urgency, the greeting is generic, the link does not match the real provider, and no legitimate provider ever asks for a password or card number by email.'
  },
  {
    id: 'phish-2',
    from: 'professor.adeyemi@globaldigitalschool.academy',
    subject: 'Your assignment feedback is attached',
    body:
      'Hello Amina, thank you for submitting the networking assignment. I have added comments in the PDF attached. Please fix section 3 and resubmit before Friday. Regards, Prof. Adeyemi.',
    indicators: ['personalised', 'expected_attachment', 'no_urgency_pressure', 'matches_context'],
    verdict: 'legitimate',
    explanation:
      'The message is personalised, matches an expected course context, contains no pressure tactic or credential request, and the attachment is expected. Still verify unexpected attachments before opening them.'
  },
  {
    id: 'phish-3',
    from: 'hr-payroll@company-benefits-portal.net',
    subject: 'Salary review: confirm your bank details',
    body:
      'Following the salary review, your payment details must be re-verified. Open the secure portal at https://company-benefits-portal.net/login and enter your bank account and PIN. This link expires in 2 hours.',
    indicators: ['unexpected_request', 'credential_request', 'urgency', 'link_mismatch'],
    verdict: 'phishing',
    explanation:
      'Salary or payroll changes are never confirmed through a new domain with a countdown. A PIN or full bank details request is a critical red flag. Verify through the official HR channel before doing anything.'
  }
]

router.get('/phishing', (req, res) => {
  res.json({
    scenarios: PHISHING_SCENARIOS.map((scenario) => ({
      id: scenario.id,
      from: scenario.from,
      subject: scenario.subject,
      body: scenario.body
    })),
    indicatorOptions: [
      'urgency',
      'lookalike_domain',
      'link_mismatch',
      'credential_request',
      'generic_greeting',
      'unexpected_request',
      'personalised',
      'expected_attachment',
      'no_urgency_pressure',
      'matches_context'
    ]
  })
})

router.post('/phishing/check', (req, res) => {
  const { scenarioId, verdict, indicators = [] } = req.body || {}
  const scenario = PHISHING_SCENARIOS.find((item) => item.id === scenarioId)
  if (!scenario) return badRequest(res, 'unknown_scenario')
  const selected = new Set(Array.isArray(indicators) ? indicators : [])
  const expected = new Set(scenario.indicators)
  const matched = [...selected].filter((item) => expected.has(item))
  const missed = [...expected].filter((item) => !selected.has(item))
  const incorrect = [...selected].filter((item) => !expected.has(item))
  const verdictCorrect = verdict === scenario.verdict
  const score = Math.round(
    (verdictCorrect ? 40 : 0) + (expected.size ? (matched.length / expected.size) * 60 : 0)
  )

  if (req.user) {
    run('INSERT INTO lab_submissions (user_id, lab, exercise, answer, score, feedback, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)', [
      req.user.id,
      'cyber',
      `phishing:${scenario.id}`,
      JSON.stringify({ verdict, indicators: [...selected] }),
      score,
      JSON.stringify({ matched, missed, incorrect }),
      nowIso()
    ])
  }

  res.json({
    score,
    verdictCorrect,
    correctVerdict: scenario.verdict,
    matched,
    missed,
    incorrect,
    explanation: scenario.explanation
  })
})

const INCIDENT_SCENARIO = {
  id: 'ransomware-1',
  title: 'Ransomware on a shared file server',
  briefing:
    'Monday 09:12. Several staff cannot open documents on the shared drive. Files have the extension .locked and a text file demands payment in cryptocurrency. You are the on-call security analyst.',
  steps: [
    {
      id: 'step-1',
      question: 'What is your first action?',
      choices: [
        { id: 'a', label: 'Isolate the affected file server from the network', impact: 25, correct: true, feedback: 'Correct. Containment first limits spread. Keep the machine powered on for evidence.' },
        { id: 'b', label: 'Email all staff asking what happened', impact: -5, correct: false, feedback: 'Communication matters, but not before containment; the infection may still be spreading.' },
        { id: 'c', label: 'Pay the ransom to restore access quickly', impact: -25, correct: false, feedback: 'Payment funds criminal activity, does not guarantee recovery and may trigger legal issues.' },
        { id: 'd', label: 'Reboot the server to clear the problem', impact: -15, correct: false, feedback: 'Rebooting can destroy volatile evidence and may re-trigger encryption on startup.' }
      ]
    },
    {
      id: 'step-2',
      question: 'Containment is in place. What next?',
      choices: [
        { id: 'a', label: 'Preserve evidence: memory capture, disk image, logs', impact: 25, correct: true, feedback: 'Correct. Evidence preservation supports forensics, legal action and root-cause analysis.' },
        { id: 'b', label: 'Delete the encrypted files to save space', impact: -20, correct: false, feedback: 'Deleting files destroys recovery options and evidence.' },
        { id: 'c', label: 'Restore from backup immediately without verification', impact: 5, correct: false, feedback: 'Restoring is the goal, but first confirm backups are clean and the entry point is closed.' }
      ]
    },
    {
      id: 'step-3',
      question: 'How do you identify the entry point?',
      choices: [
        { id: 'a', label: 'Review authentication logs and email gateway records', impact: 20, correct: true, feedback: 'Correct. Phishing and exposed RDP/VPN credentials are the most common initial access vectors.' },
        { id: 'b', label: 'Assume it was a hacker and stop investigating', impact: -15, correct: false, feedback: 'Without root cause the same entry point will be used again.' },
        { id: 'c', label: 'Ask staff to reset all passwords immediately, then stop', impact: 5, correct: false, feedback: 'Useful containment, but incomplete: the technical entry point must still be identified.' }
      ]
    },
    {
      id: 'step-4',
      question: 'What do you report and to whom?',
      choices: [
        { id: 'a', label: 'Notify management, document timeline, follow legal/regulatory duties', impact: 20, correct: true, feedback: 'Correct. Incident reporting is a documented obligation with legal deadlines in many countries.' },
        { id: 'b', label: 'Keep it internal to avoid reputational damage', impact: -20, correct: false, feedback: 'Concealing a breach can be a legal offence and increases harm.' },
        { id: 'c', label: 'Post details publicly on social media', impact: -10, correct: false, feedback: 'Public disclosure before containment and legal review is harmful.' }
      ]
    },
    {
      id: 'step-5',
      question: 'Which improvement prevents recurrence?',
      choices: [
        { id: 'a', label: 'Offline, tested backups plus MFA and least privilege', impact: 20, correct: true, feedback: 'Correct. Immutable/offline backups, MFA and least privilege are the core defences.' },
        { id: 'b', label: 'Buy antivirus and consider the incident closed', impact: -10, correct: false, feedback: 'Antivirus alone does not stop modern ransomware.' },
        { id: 'c', label: 'Disable all backups to avoid encryption', impact: -25, correct: false, feedback: 'That removes your recovery capability entirely.' }
      ]
    }
  ]
}

router.get('/incident', (req, res) => {
  res.json({
    scenario: {
      id: INCIDENT_SCENARIO.id,
      title: INCIDENT_SCENARIO.title,
      briefing: INCIDENT_SCENARIO.briefing,
      steps: INCIDENT_SCENARIO.steps.map((step) => ({
        id: step.id,
        question: step.question,
        choices: step.choices.map((choice) => ({ id: choice.id, label: choice.label }))
      }))
    }
  })
})

router.post('/incident/decide', (req, res) => {
  const { stepId, choiceId, history = [] } = req.body || {}
  const step = INCIDENT_SCENARIO.steps.find((item) => item.id === stepId)
  if (!step) return badRequest(res, 'unknown_step')
  const choice = step.choices.find((item) => item.id === choiceId)
  if (!choice) return badRequest(res, 'unknown_choice')
  const previous = Array.isArray(history)
    ? history.reduce((sum, entry) => {
        const found = INCIDENT_SCENARIO.steps
          .find((item) => item.id === entry.stepId)
          ?.choices.find((item) => item.id === entry.choiceId)
        return sum + (found?.impact || 0)
      }, 0)
    : 0
  const total = previous + choice.impact
  const finished = INCIDENT_SCENARIO.steps[INCIDENT_SCENARIO.steps.length - 1].id === stepId

  if (finished && req.user) {
    const score = Math.max(0, Math.min(100, total))
    run('INSERT INTO lab_submissions (user_id, lab, exercise, answer, score, feedback, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)', [
      req.user.id,
      'cyber',
      'incident-response',
      JSON.stringify([...history, { stepId, choiceId }]),
      score,
      JSON.stringify({ impact: total }),
      nowIso()
    ])
    logEvent(req.user.id, 'lab_incident_complete', { score })
  }

  res.json({
    impact: choice.impact,
    correct: !!choice.correct,
    feedback: choice.feedback,
    total,
    finished,
    grade: finished ? (total >= 80 ? 'excellent' : total >= 50 ? 'competent' : 'needs_review') : null
  })
})

const NETWORK_DRILLS = [
  {
    id: 'trouble-1',
    symptom: 'A workstation can reach 192.168.1.10 but not google.com. The IP is 192.168.1.57/24, gateway 192.168.1.1.',
    options: [
      { id: 'a', label: 'Check DNS resolution and the configured DNS servers', correct: true, feedback: 'Correct. Reachable local hosts but no internet names points to DNS (or gateway) rather than physical connectivity.' },
      { id: 'b', label: 'Replace the network cable', correct: false, feedback: 'A cable fault would also block the local host at 192.168.1.10.' },
      { id: 'c', label: 'Reinstall the operating system', correct: false, feedback: 'Far too destructive for a name-resolution symptom.' }
    ]
  },
  {
    id: 'trouble-2',
    symptom: 'Two devices in the same VLAN cannot communicate, but both have link lights and correct-looking IPs.',
    options: [
      { id: 'a', label: 'Compare subnet mask and default gateway, then test with ping', correct: true, feedback: 'Correct. A mismatched mask puts the peers in different subnets; ping confirms reachability.' },
      { id: 'b', label: 'Reboot the core switch during working hours', correct: false, feedback: 'A disruptive action without evidence — always test narrowly first.' },
      { id: 'c', label: 'Change both devices to a /8 network', correct: false, feedback: 'Widening the mask without understanding the design can cause larger problems.' }
    ]
  }
]

router.get('/troubleshoot', (req, res) => {
  res.json({ drills: NETWORK_DRILLS.map((drill) => ({ id: drill.id, symptom: drill.symptom, options: drill.options.map(({ id, label }) => ({ id, label })) })) })
})

router.post('/troubleshoot/answer', (req, res) => {
  const { drillId, optionId } = req.body || {}
  const drill = NETWORK_DRILLS.find((item) => item.id === drillId)
  if (!drill) return badRequest(res, 'unknown_drill')
  const option = drill.options.find((item) => item.id === optionId)
  if (!option) return badRequest(res, 'unknown_option')
  if (req.user) {
    run('INSERT INTO lab_submissions (user_id, lab, exercise, answer, score, feedback, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)', [
      req.user.id,
      'networking',
      `troubleshoot:${drill.id}`,
      optionId,
      option.correct ? 100 : 0,
      option.feedback,
      nowIso()
    ])
  }
  res.json({ correct: !!option.correct, feedback: option.feedback })
})

const SQL_SETUP = `
CREATE TABLE departments (id INTEGER PRIMARY KEY, name TEXT NOT NULL);
CREATE TABLE employees (id INTEGER PRIMARY KEY, name TEXT NOT NULL, department_id INTEGER, salary INTEGER, hired_on TEXT);
INSERT INTO departments VALUES (1,'Engineering'),(2,'Security'),(3,'Data'),(4,'Design');
INSERT INTO employees VALUES
 (1,'Amina Yusuf',1,52000,'2021-03-01'),
 (2,'Luca Bianchi',2,61000,'2019-07-15'),
 (3,'Sofia Rossi',1,48000,'2022-01-10'),
 (4,'Kwame Mensah',3,57000,'2020-11-02'),
 (5,'Marie Dubois',2,65000,'2018-05-21'),
 (6,'Diego Alvarez',4,44000,'2023-02-13'),
 (7,'Chen Wei',3,72000,'2017-09-04'),
 (8,'Fatima Noor',1,50000,'2022-08-30');
`

const SQL_EXERCISES = [
  {
    id: 'sql-1',
    title: 'List engineers earning more than 49,000',
    prompt: 'Return name and salary of employees in the Engineering department (id 1) with salary greater than 49000, ordered by salary descending.',
    expected: [
      ['Amina Yusuf', 52000],
      ['Fatima Noor', 50000]
    ]
  },
  {
    id: 'sql-2',
    title: 'Average salary per department',
    prompt: 'Return department name and average salary (rounded to the nearest integer) for every department, ordered by department name.',
    expected: [
      ['Data', 64500],
      ['Design', 44000],
      ['Engineering', 50000],
      ['Security', 63000]
    ]
  },
  {
    id: 'sql-3',
    title: 'Most recent hires',
    prompt: 'Return name and hired_on for the three employees hired most recently, newest first.',
    expected: [
      ['Diego Alvarez', '2023-02-13'],
      ['Fatima Noor', '2022-08-30'],
      ['Sofia Rossi', '2022-01-10']
    ]
  }
]

let sqlModulePromise = null
async function getSqlModule() {
  if (!sqlModulePromise) {
    const wasmPath = path.join(ROOT, 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm')
    sqlModulePromise = initSqlJs({ locateFile: () => wasmPath })
  }
  return sqlModulePromise
}

router.get('/sql', (req, res) => {
  res.json({
    schema: [
      { table: 'departments', columns: ['id', 'name'] },
      { table: 'employees', columns: ['id', 'name', 'department_id', 'salary', 'hired_on'] }
    ],
    exercises: SQL_EXERCISES.map(({ id, title, prompt }) => ({ id, title, prompt }))
  })
})

router.post('/sql/run', requireAuth, async (req, res) => {
  const limit = rateLimit(`lab-sql:${req.user.id}`, 30, 60_000)
  if (!limit.allowed) return res.status(429).json({ error: 'too_many_requests' })
  const query = String(req.body?.query || '').trim()
  if (!query) return badRequest(res, 'query_required')
  if (query.length > 2000) return badRequest(res, 'query_too_long')
  const normalised = query.replace(/;+\s*$/, '')
  if (/;/.test(normalised)) return badRequest(res, 'single_statement_only')
  if (!/^\s*(select|with)\b/i.test(normalised)) return badRequest(res, 'select_only')
  if (/\b(attach|detach|pragma|load_extension|writefile|readfile)\b/i.test(normalised)) return badRequest(res, 'forbidden_keyword')

  const SQL = await getSqlModule()
  const database = new SQL.Database()
  try {
    database.exec(SQL_SETUP)
    const started = Date.now()
    const results = database.exec(normalised)
    const elapsedMs = Date.now() - started
    const first = results[0]
    const columns = first ? first.columns : []
    const rows = first ? first.values.slice(0, 100) : []
    let exerciseResult = null
    if (req.body?.exerciseId) {
      const exercise = SQL_EXERCISES.find((item) => item.id === req.body.exerciseId)
      if (exercise) {
        const matches =
          JSON.stringify(rows.map((row) => row.map((cell) => (typeof cell === 'number' ? Number(cell.toFixed(0)) : cell)))) ===
          JSON.stringify(exercise.expected)
        exerciseResult = { exerciseId: exercise.id, passed: matches, expected: exercise.expected }
        run('INSERT INTO lab_submissions (user_id, lab, exercise, answer, score, feedback, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)', [
          req.user.id,
          'programming',
          `sql:${exercise.id}`,
          query,
          matches ? 100 : 0,
          JSON.stringify({ rowCount: rows.length }),
          nowIso()
        ])
      }
    }
    res.json({ columns, rows, rowCount: rows.length, elapsedMs, exercise: exerciseResult })
  } catch (error) {
    res.status(400).json({ error: 'sql_error', message: String(error.message || error).slice(0, 300) })
  } finally {
    database.close()
  }
})

router.post('/code/run', requireAuth, (req, res) => {
  const limit = rateLimit(`lab-code:${req.user.id}`, 40, 60_000)
  if (!limit.allowed) return res.status(429).json({ error: 'too_many_requests' })
  const code = String(req.body?.code || '')
  if (!code) return badRequest(res, 'code_required')
  if (code.length > 20000) return badRequest(res, 'code_too_long')

  const output = []
  const sandbox = {
    console: {
      log: (...args) => output.push(args.map(formatValue).join(' ')),
      error: (...args) => output.push(`[error] ${args.map(formatValue).join(' ')}`),
      warn: (...args) => output.push(`[warn] ${args.map(formatValue).join(' ')}`),
      info: (...args) => output.push(args.map(formatValue).join(' '))
    },
    Math,
    JSON,
    Date,
    Number,
    String,
    Boolean,
    Array,
    Object,
    Map,
    Set,
    RegExp,
    Error,
    parseInt,
    parseFloat,
    isNaN,
    isFinite,
    setTimeout: undefined,
    setInterval: undefined,
    fetch: undefined,
    require: undefined,
    process: undefined
  }
  const context = vm.createContext(sandbox, { codeGeneration: { strings: false, wasm: false } })
  const started = Date.now()
  try {
    const result = vm.runInContext(code, context, { timeout: 1000, displayErrors: true })
    const elapsed = Date.now() - started
    res.json({
      ok: true,
      output,
      result: result === undefined ? null : formatValue(result),
      elapsedMs: elapsed,
      note: 'JavaScript runs in an isolated context with a 1 second limit and no access to the filesystem, network or platform data.'
    })
  } catch (error) {
    res.status(400).json({
      ok: false,
      error: String(error.message || error).slice(0, 400),
      errorName: error.name,
      output,
      elapsedMs: Date.now() - started
    })
  }
})

function formatValue(value) {
  if (typeof value === 'string') return value
  try {
    return JSON.stringify(value)
  } catch {
    return String(value)
  }
}

const DEBUG_EXERCISE = {
  id: 'debug-1',
  title: 'Fix the average function',
  broken: `function average(numbers) {\n  let total = 0\n  for (let i = 0; i <= numbers.length; i++) {\n    total += numbers[i]\n  }\n  return total / numbers.length\n}\nconsole.log(average([4, 8, 15, 16, 23, 42]))`,
  expected: '18',
  hints: [
    'Look carefully at the loop condition: it runs one iteration too many.',
    'The extra iteration adds undefined to total, which makes the result NaN.',
    'Change i <= numbers.length to i < numbers.length.'
  ]
}

router.get('/debug', (req, res) => {
  res.json({ exercise: DEBUG_EXERCISE })
})

router.post('/debug/check', (req, res) => {
  const code = String(req.body?.code || '')
  if (!code) return badRequest(res, 'code_required')
  const output = []
  const sandbox = { console: { log: (...args) => output.push(args.map(formatValue).join(' ')) }, Math, JSON, Number, Array, String }
  const context = vm.createContext(sandbox, { codeGeneration: { strings: false, wasm: false } })
  let error = null
  try {
    vm.runInContext(code, context, { timeout: 1000 })
  } catch (caught) {
    error = String(caught.message || caught)
  }
  const passed = !error && output.join(' ').trim() === DEBUG_EXERCISE.expected
  if (req.user) {
    run('INSERT INTO lab_submissions (user_id, lab, exercise, answer, score, feedback, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)', [
      req.user.id,
      'programming',
      'debug-1',
      code,
      passed ? 100 : 0,
      JSON.stringify({ output, error }),
      nowIso()
    ])
  }
  res.json({
    passed,
    output,
    error,
    expected: DEBUG_EXERCISE.expected,
    hint: passed ? null : DEBUG_EXERCISE.hints[0]
  })
})

const PROMPT_CRITERIA = [
  { id: 'role', label: 'Defines a role for the assistant', test: (text) => /you are|act as|sei un|agisci come|tu es|eres un|você é/i.test(text) },
  { id: 'task', label: 'States one clear task', test: (text) => text.length > 40 },
  { id: 'context', label: 'Provides context or audience', test: (text) => /context|audience|student|beginner|for a|per un|pour un|para un|para um/i.test(text) },
  { id: 'format', label: 'Specifies the output format', test: (text) => /format|json|list|table|bullet|steps|markdown|formato|formato|liste/i.test(text) },
  { id: 'constraints', label: 'Adds constraints (length, tone, limits)', test: (text) => /max|limit|no more than|words|tone|avoid|do not|max\\.|máximo|máx\.|maximum/i.test(text) },
  { id: 'examples', label: 'Includes an example or expected result', test: (text) => /example|e\.g\.|for instance|esempio|exemple|ejemplo|exemplo/i.test(text) },
  { id: 'success', label: 'Defines how success will be judged', test: (text) => /criteria|success|checklist|verify|quality|critérios|critères|criterios/i.test(text) }
]

router.post('/prompt/analyse', (req, res) => {
  const prompt = String(req.body?.prompt || '').trim()
  if (!prompt) return badRequest(res, 'prompt_required')
  const checks = PROMPT_CRITERIA.map((criterion) => ({
    id: criterion.id,
    label: criterion.label,
    passed: criterion.test(prompt)
  }))
  const passed = checks.filter((check) => check.passed).length
  const score = Math.round((passed / checks.length) * 100)
  const wordCount = prompt.split(/\s+/).filter(Boolean).length

  const improved = [
    'You are an experienced instructor in ' + (/cyber|security|sicurezza|sécurité|seguridad|segurança/i.test(prompt) ? 'cybersecurity' : 'digital technology') + '.',
    'Task: ' + prompt.split(/\n/)[0].slice(0, 180),
    'Audience and context: a beginner student working on a practical exercise.',
    'Output format: a numbered list of steps, each with one example.',
    'Constraints: maximum 250 words, plain language, no invented facts.',
    'Success criteria: the student can complete the task unaided after reading your answer.'
  ].join('\n')

  if (req.user) {
    run('INSERT INTO lab_submissions (user_id, lab, exercise, answer, score, feedback, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)', [
      req.user.id,
      'ai',
      'prompt-analyse',
      prompt,
      score,
      JSON.stringify({ checks: checks.map((check) => check.id) }),
      nowIso()
    ])
  }

  res.json({
    score,
    wordCount,
    checks,
    improved,
    note: 'This analysis is deterministic and runs without any AI provider. Connect a provider to have the AI teacher critique your prompt conversationally.'
  })
})

const WEB_STARTERS = [
  {
    id: 'profile',
    title: 'Personal profile page',
    html: `<main class="card">\n  <h1>Amina Yusuf</h1>\n  <p class="role">Cybersecurity student</p>\n  <p>I am learning defensive security, networking and Python.</p>\n  <ul>\n    <li>Course: Introduction to Cybersecurity</li>\n    <li>Level: Beginner</li>\n  </ul>\n</main>`,
    css: `body { font-family: system-ui, sans-serif; background: #071426; color: #e6f0ff; padding: 24px; }\n.card { max-width: 420px; margin: auto; background: #0c1f38; padding: 24px; border-radius: 16px; }\nh1 { margin: 0 0 4px; }\n.role { color: #14b88a; font-weight: 600; margin: 0 0 16px; }`
  },
  {
    id: 'landing',
    title: 'Course landing section',
    html: `<section class="hero">\n  <h1>Learn AI, safely.</h1>\n  <p>Practical, instructor-guided technology training.</p>\n  <a class="btn" href="#">Start learning</a>\n</section>`,
    css: `body { margin: 0; font-family: system-ui, sans-serif; }\n.hero { padding: 64px 24px; text-align: center; background: linear-gradient(135deg,#071426,#132c4c); color: #fff; }\n.btn { display: inline-block; margin-top: 16px; background: #14b88a; color: #04101f; padding: 12px 20px; border-radius: 999px; text-decoration: none; font-weight: 700; }`
  }
]

router.get('/web/starters', (req, res) => {
  res.json({ starters: WEB_STARTERS })
})

router.post('/web/review', (req, res) => {
  const html = String(req.body?.html || '')
  const css = String(req.body?.css || '')
  const checks = [
    { id: 'doctype', label: 'Page declares a doctype or is a fragment', passed: true },
    { id: 'lang', label: 'Text content uses semantic headings', passed: /<h1[\s>]/i.test(html) },
    { id: 'alt', label: 'Images have alt text', passed: !/<img/i.test(html) || /<img[^>]+alt=/i.test(html) },
    { id: 'labels', label: 'Form inputs have labels', passed: !/<input/i.test(html) || /<label/i.test(html) },
    { id: 'viewport', label: 'Layout works on mobile (no fixed pixel width)', passed: !/width:\s*\d{3,}px/i.test(css) },
    { id: 'contrast', label: 'Text colour and background are both declared', passed: /color:/i.test(css) && /background/i.test(css) }
  ]
  const passed = checks.filter((check) => check.passed).length
  if (req.user) {
    run('INSERT INTO lab_submissions (user_id, lab, exercise, answer, score, feedback, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)', [
      req.user.id,
      'web',
      'review',
      null,
      Math.round((passed / checks.length) * 100),
      JSON.stringify({ checks: checks.filter((check) => check.passed).map((check) => check.id) }),
      nowIso()
    ])
  }
  res.json({ checks, score: Math.round((passed / checks.length) * 100) })
})

router.get('/history', requireAuth, (req, res) => {
  const rows = all('SELECT * FROM lab_submissions WHERE user_id = ? ORDER BY id DESC LIMIT 50', [req.user.id])
  res.json({
    submissions: rows.map((row) => ({
      id: row.id,
      lab: row.lab,
      exercise: row.exercise,
      score: row.score,
      createdAt: row.created_at
    }))
  })
})

export default router
