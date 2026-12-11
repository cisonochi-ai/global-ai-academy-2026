/**
 * Curriculum data for Global Digital School — AI Technology & Professional Academy.
 *
 * course(title, level, tier, hours, summary, topics[4], practicalExercise)
 * Every topic becomes a lesson; the exercise becomes the lesson's practice task.
 * Administrators and instructors can edit or extend all of this from the
 * admin dashboard, so this file is the launch curriculum, not a fixed limit.
 */

const c = (title, level, tier, hours, summary, topics, exercise) => ({
  title,
  level,
  tier,
  hours,
  summary,
  topics,
  exercise
})

export const DEPARTMENTS = [
  {
    slug: 'cybersecurity',
    code: 'A',
    title: 'Cybersecurity and Ethical Hacking',
    tagline: 'Defend systems, understand attackers, practise safely',
    description:
      'A defensive-first security school. Students learn how systems are attacked so they can protect them, always inside authorised, isolated educational environments.',
    icon: 'shield',
    color: '#0ea5e9',
    courses: [
      c('Introduction to Cybersecurity', 'beginner', 'free', 14,
        'The foundations of digital defence: threats, controls and safe practice.',
        [
          'The CIA triad — how confidentiality, integrity and availability guide every security decision',
          'Common threat families: malware, phishing, ransomware and social engineering',
          'Defence in depth — firewalls, patching, least privilege and monitoring working together',
          'Authorised practice — the legal and ethical boundaries of security testing'
        ],
        'Map the threats facing a small clinic network and propose three defensive controls.'),
      c('Computer and Network Security', 'beginner', 'free', 16,
        'Securing hosts, services and network traffic in everyday environments.',
        [
          'Host hardening — accounts, services, updates and endpoint protection',
          'Network segmentation, VLANs and why flat networks are dangerous',
          'Encryption in transit — TLS, VPNs and secure remote access',
          'Monitoring basics — logs, alerts and what to look for first'
        ],
        'Design a segmented network for a school with guest, staff and server zones.'),
      c('Ethical Hacking', 'intermediate', 'professional', 22,
        'The attacker mindset applied lawfully: reconnaissance, exploitation concepts and reporting.',
        [
          'Rules of engagement — scope, authorisation and reporting obligations',
          'Reconnaissance and footprinting of an in-scope lab target',
          'Common weakness classes: injection, broken access control, misconfiguration',
          'Writing a clear, reproducible security finding'
        ],
        'Complete a guided lab walkthrough of an intentionally vulnerable app and document three findings.'),
      c('Penetration Testing', 'intermediate', 'professional', 24,
        'A structured methodology from scoping to final report.',
        [
          'Scoping, threat modelling and test planning',
          'Vulnerability discovery with authenticated and unauthenticated testing',
          'Safe validation of findings and proof-of-concept discipline',
          'Reporting, risk rating and remediation guidance for clients'
        ],
        'Produce a penetration test plan and report template for a fictional client.'),
      c('Vulnerability Assessment', 'intermediate', 'professional', 18,
        'Finding, prioritising and tracking weaknesses across an estate.',
        [
          'Asset inventory and why you cannot protect what you cannot see',
          'Authenticated versus unauthenticated scanning and false positives',
          'CVSS scoring and business context in prioritisation',
          'Remediation tracking and re-testing cycles'
        ],
        'Score six sample findings and order them into a 30-day remediation plan.'),
      c('Cyber Threat Intelligence', 'advanced', 'premium', 20,
        'Turning raw indicators into decisions.',
        [
          'Intelligence requirements and the intelligence cycle',
          'Indicator types and the pyramid of pain',
          'Threat actor profiles, TTPs and MITRE ATT&CK mapping',
          'Feeding intelligence into detection and response'
        ],
        'Build an intelligence requirement set for a retail business and map three TTPs.'),
      c('Malware Analysis and Defence', 'advanced', 'premium', 24,
        'Understanding malicious software safely.',
        [
          'Isolated analysis environments and containment rules',
          'Static analysis — strings, headers, imports and packers',
          'Behavioural analysis in a sandbox and reading the telemetry',
          'Detection engineering and mitigation from analysis results'
        ],
        'Analyse a sample report in the lab and write three detection ideas.'),
      c('Digital Forensics', 'intermediate', 'professional', 20,
        'Collecting and preserving digital evidence correctly.',
        [
          'Evidence handling, chain of custody and order of volatility',
          'Disk and file system artefacts of user activity',
          'Memory forensics concepts and volatile evidence',
          'Timeline reconstruction and forensic reporting'
        ],
        'Build an evidence collection checklist for a stolen-laptop incident.'),
      c('Security Operations Centre (SOC)', 'intermediate', 'professional', 18,
        'Working a modern security operations desk.',
        [
          'SOC roles, tiers and the alert lifecycle',
          'SIEM fundamentals — log sources, correlation and tuning',
          'Triage discipline: severity, context and escalation criteria',
          'Metrics that show whether detection is improving'
        ],
        'Triage five sample alerts and justify each escalation decision.'),
      c('Incident Response', 'advanced', 'professional', 20,
        'Containing, eradicating and recovering from real incidents.',
        [
          'The incident response lifecycle and pre-agreed playbooks',
          'Containment decisions and preserving evidence under pressure',
          'Eradication, recovery and validating that the threat is gone',
          'Post-incident review, lessons learned and communication'
        ],
        'Write an incident response playbook for a ransomware infection.'),
      c('Information Security Management', 'advanced', 'premium', 18,
        'Running a security programme, not just tools.',
        [
          'Governance, roles and the security management system',
          'Risk treatment, policies and control frameworks (ISO 27001 concepts)',
          'Awareness programmes and human risk',
          'Audit readiness and continuous improvement'
        ],
        'Draft a one-page security policy for a 40-person company.'),
      c('Cybersecurity Risk Management', 'intermediate', 'professional', 16,
        'Making security decisions with limited time and budget.',
        [
          'Risk identification, likelihood and impact estimation',
          'Risk registers, ownership and treatment options',
          'Third-party and supply-chain risk',
          'Communicating risk to executives and boards'
        ],
        'Build a five-item risk register with owners and treatment choices.')
    ]
  },
  {
    slug: 'artificial-intelligence',
    code: 'B',
    title: 'Artificial Intelligence and Machine Learning',
    tagline: 'Understand, build and govern intelligent systems',
    description:
      'From how models actually work to shipping AI products responsibly, with hands-on practice in the AI Development Lab.',
    icon: 'brain',
    color: '#8b5cf6',
    courses: [
      c('Introduction to Artificial Intelligence', 'beginner', 'free', 12,
        'What AI is, what it is not, and where it is already used.',
        [
          'AI, machine learning and generative AI — how the terms relate',
          'How a model learns from examples instead of explicit rules',
          'Where AI works well and where it fails badly',
          'Responsible use, bias and verification of AI output'
        ],
        'List three AI use cases in your own field and identify the risk in each.'),
      c('Generative AI', 'beginner', 'free', 12,
        'How text, image and code generation works in practice.',
        [
          'What generative models predict and why that produces fluent text',
          'Capabilities and limits: hallucination, context and freshness',
          'Prompting patterns for reliable, verifiable output',
          'Using generated content ethically and checking it before publishing'
        ],
        'Write three prompts for one task and compare the outputs critically.'),
      c('Machine Learning', 'intermediate', 'professional', 20,
        'The supervised learning workflow end to end.',
        [
          'Features, labels and the difference between training and inference',
          'Train, validation and test splits to avoid fooling yourself',
          'Bias-variance trade-off and overfitting detection',
          'Evaluation metrics that match the real business cost of errors'
        ],
        'Train a small classifier in the lab and report accuracy and failure cases.'),
      c('Deep Learning Fundamentals', 'advanced', 'premium', 22,
        'Neural networks, from a single neuron to transformers.',
        [
          'Neurons, weights, activation functions and gradient descent',
          'Backpropagation and why training needs good data and compute',
          'Convolutional and sequence architectures and their use cases',
          'Transformers and attention at a conceptual level'
        ],
        'Explain in plain language why a deep model fails on out-of-distribution data.'),
      c('Prompt Engineering', 'beginner', 'free', 10,
        'Designing instructions that produce reliable results.',
        [
          'Role, task, constraints and output format in a prompt',
          'Few-shot examples and why they change behaviour',
          'Chain-of-thought style reasoning requests and their limits',
          'Testing prompts systematically and documenting results'
        ],
        'Build a reusable prompt template for a real task in your work.'),
      c('AI Automation', 'intermediate', 'professional', 14,
        'Connecting AI steps into reliable workflows.',
        [
          'Mapping a manual process before automating any part of it',
          'Trigger, transform, decide and deliver — the automation skeleton',
          'Validation gates and human review for high-risk steps',
          'Monitoring automations and handling failures gracefully'
        ],
        'Design an automation that triages support emails with a human check.'),
      c('Building AI Assistants', 'intermediate', 'professional', 18,
        'Turning a model into a useful assistant with context and memory.',
        [
          'Assistant design: scope, persona and guardrails',
          'Giving the assistant knowledge through retrieval of your documents',
          'Conversation state, memory and follow-up handling',
          'Evaluation, red-teaming and safe failure modes'
        ],
        'Design an assistant for a school office with scope and refusal rules.'),
      c('AI Chatbot Development', 'intermediate', 'professional', 18,
        'Building and deploying conversational interfaces.',
        [
          'Dialogue design and the difference between scripts and models',
          'Tool use: letting a bot query real data safely',
          'Handling ambiguity, escalation and out-of-scope requests',
          'Measuring chatbot quality with real conversation samples'
        ],
        'Build a small FAQ bot flow with escalation to a human.'),
      c('AI Application Development', 'advanced', 'premium', 22,
        'Shipping an AI feature inside a real product.',
        [
          'Server-side integration so keys never reach the browser',
          'Streaming, latency, cost and rate-limit considerations',
          'Structured output, validation and retry strategies',
          'Observability: logging prompts, outputs and user feedback'
        ],
        'Specify an AI feature with its API contract, limits and fallback behaviour.'),
      c('AI Business Solutions', 'intermediate', 'professional', 14,
        'Choosing AI projects that actually pay for themselves.',
        [
          'Finding high-volume, low-risk processes worth automating',
          'Cost, benefit and payback estimation',
          'Change management and staff adoption',
          'Vendor versus build decisions'
        ],
        'Produce a business case for one AI project with estimated payback.'),
      c('Responsible AI', 'intermediate', 'professional', 12,
        'Fairness, transparency and accountability in deployed systems.',
        [
          'Bias sources in data, labels and objectives',
          'Transparency, explainability and human oversight',
          'Privacy, consent and data minimisation',
          'Governance checklists before an AI feature goes live'
        ],
        'Write a responsible AI checklist for a customer-facing assistant.')
    ]
  },
  {
    slug: 'software-development',
    code: 'C',
    title: 'Software and Application Development',
    tagline: 'From first line of code to shipped software',
    description:
      'Practical programming and engineering, taught with real editors, real execution and code review feedback in the Programming Lab.',
    icon: 'code',
    color: '#0d9673',
    courses: [
      c('Computer Programming Fundamentals', 'beginner', 'free', 14,
        'Programming concepts that transfer to every language.',
        [
          'Variables, data types and expressions',
          'Control flow: conditions, loops and early exits',
          'Functions, parameters and return values',
          'Debugging methodically: read the error, isolate, test, fix'
        ],
        'Write a program that validates user input and reports clear errors.'),
      c('HTML', 'beginner', 'free', 8,
        'The structure of every web page.',
        [
          'Document structure and semantic elements',
          'Headings, lists, links and images with accessible text',
          'Forms, labels and input types',
          'Semantic HTML that search engines and screen readers understand'
        ],
        'Build a semantic one-page profile in the Web Development Lab.'),
      c('CSS', 'beginner', 'free', 10,
        'Styling, layout and responsive design.',
        [
          'Selectors, the cascade and specificity',
          'The box model, spacing and typography scales',
          'Flexbox and CSS Grid for real layouts',
          'Responsive design with media queries and fluid units'
        ],
        'Recreate a card layout that works on phone, tablet and desktop.'),
      c('JavaScript', 'beginner', 'free', 16,
        'Making pages interactive and thinking in logic.',
        [
          'Values, operators and type coercion traps',
          'Functions, arrays and objects in everyday use',
          'DOM events and updating the page from data',
          'Asynchronous work: promises, async/await and error handling'
        ],
        'Build a to-do list with add, complete and filter behaviour.'),
      c('Python', 'beginner', 'free', 18,
        'A clear, practical first programming language.',
        [
          'Syntax, indentation and the standard library mindset',
          'Data structures: lists, dictionaries, sets and tuples',
          'Functions, modules and virtual environments',
          'Reading files, handling errors and writing useful scripts'
        ],
        'Write a script that reads a CSV file and prints a summary report.'),
      c('Web Development', 'intermediate', 'professional', 24,
        'Full-stack fundamentals: client, server and data.',
        [
          'How the browser, HTTP and the server actually talk',
          'Building and consuming a JSON API',
          'Server-side rendering versus client-side applications',
          'Sessions, authentication and protecting user data'
        ],
        'Build a small API with one protected endpoint and a form that uses it.'),
      c('Mobile Application Development', 'intermediate', 'professional', 22,
        'Designing and building for phones and tablets.',
        [
          'Mobile constraints: touch targets, offline states and battery',
          'Navigation patterns and platform expectations',
          'Local storage and syncing with a backend',
          'Testing on real device sizes and accessibility settings'
        ],
        'Design the screen flow for a mobile study planner.'),
      c('Database Development', 'intermediate', 'professional', 18,
        'Modelling data and writing safe queries.',
        [
          'Tables, keys, relationships and normalisation',
          'SQL queries: filtering, joining and aggregating',
          'Transactions, constraints and data integrity',
          'Indexes, query plans and performance basics'
        ],
        'Design a schema for course enrolments and write three reporting queries.'),
      c('API Development', 'intermediate', 'professional', 16,
        'Interfaces other software can rely on.',
        [
          'REST resource design and predictable URLs',
          'Request validation and clear error responses',
          'Authentication, authorisation and rate limiting',
          'Versioning, documentation and backwards compatibility'
        ],
        'Design an API contract for a library lending service.'),
      c('Software Engineering', 'advanced', 'premium', 20,
        'Working on software as part of a team over time.',
        [
          'Requirements, user stories and definition of done',
          'Architecture boundaries and separation of concerns',
          'Code review, testing strategy and technical debt',
          'Releases, rollbacks and incident ownership'
        ],
        'Write an architecture note and test plan for a feature you use daily.'),
      c('Git and Version Control', 'beginner', 'free', 8,
        'Collaborating safely on code.',
        [
          'Commits, branches and a readable history',
          'Merging, rebasing concepts and resolving conflicts',
          'Pull requests and review etiquette',
          'Recovering mistakes without losing work'
        ],
        'Practise a branch, commit, merge and conflict resolution cycle.')
    ]
  },
  {
    slug: 'networking-cloud',
    code: 'D',
    title: 'Networking and Cloud Computing',
    tagline: 'Build, connect and secure the infrastructure behind services',
    description:
      'From IP addressing and routing to Linux servers and cloud platforms, with subnetting and configuration practice in the Networking Lab.',
    icon: 'network',
    color: '#f59e0b',
    courses: [
      c('Computer Networking', 'beginner', 'free', 16,
        'How data moves from one machine to another.',
        [
          'The OSI and TCP/IP models and what each layer really does',
          'IP addressing, subnets, gateways and private ranges',
          'Switching, routing, DNS and DHCP in everyday networks',
          'Diagnosing connectivity problems layer by layer'
        ],
        'Subnet a /24 network into four departments and test your plan in the lab.'),
      c('Network Administration', 'intermediate', 'professional', 20,
        'Keeping a network reliable and documented.',
        [
          'Address plans, DHCP scopes and DNS records',
          'VLANs, trunking and inter-VLAN routing',
          'User, group and access administration',
          'Backups, monitoring and change control'
        ],
        'Produce an IP addressing and VLAN plan for a two-floor office.'),
      c('Linux Administration', 'intermediate', 'professional', 20,
        'Command-line confidence on real servers.',
        [
          'Filesystem layout, permissions and ownership',
          'Users, groups, sudo and secure remote access',
          'Services, logs and process management with systemd',
          'Package management, updates and scheduled tasks'
        ],
        'Write the commands to harden a fresh Linux server and explain each one.'),
      c('Windows Server', 'intermediate', 'professional', 18,
        'Core Windows infrastructure services.',
        [
          'Roles, features and server management basics',
          'Active Directory concepts: domains, users and groups',
          'File sharing, permissions and Group Policy fundamentals',
          'Windows Server patching, backup and monitoring'
        ],
        'Plan an Active Directory structure for a 60-person organisation.'),
      c('Cloud Computing', 'beginner', 'free', 12,
        'What cloud platforms provide and how to use them sensibly.',
        [
          'IaaS, PaaS and SaaS and choosing between them',
          'Regions, availability zones and resilience',
          'Identity, access and the shared responsibility model',
          'Cost control: rightsizing, budgets and alerts'
        ],
        'Compare three deployment options for a student portal and justify one.'),
      c('AWS Fundamentals', 'intermediate', 'professional', 18,
        'The core AWS building blocks.',
        [
          'Accounts, IAM users, roles and least privilege',
          'Compute and storage choices: instances, containers and object storage',
          'Networking: VPCs, subnets, security groups and load balancing',
          'Monitoring, billing alarms and free-tier limits'
        ],
        'Sketch a VPC design for a web application with a database.'),
      c('Microsoft Azure Fundamentals', 'intermediate', 'professional', 18,
        'Azure core services and governance.',
        [
          'Subscriptions, resource groups and naming conventions',
          'Compute and storage options in Azure',
          'Entra ID concepts, roles and conditional access',
          'Cost management, budgets and policy guardrails'
        ],
        'Design a resource group structure with tagging and budget rules.'),
      c('Server Management', 'advanced', 'premium', 18,
        'Operating servers that stay up.',
        [
          'Provisioning, configuration baselines and golden images',
          'Monitoring, alerting and capacity planning',
          'Patch management and maintenance windows',
          'Disaster recovery, restore tests and documentation'
        ],
        'Write a runbook for patching a production server without downtime.'),
      c('Network Configuration', 'intermediate', 'professional', 16,
        'Configuring the devices that carry traffic.',
        [
          'Interface configuration and addressing on switches and routers',
          'Static and dynamic routing concepts',
          'ACLs, port security and basic traffic filtering',
          'Configuration backup and safe change practice'
        ],
        'Write a configuration checklist for a new branch router.'),
      c('Cloud Security', 'advanced', 'premium', 20,
        'Protecting workloads and identities in the cloud.',
        [
          'Identity as the primary security boundary',
          'Storage and database exposure — the most common cloud mistake',
          'Logging, detection and CloudTrail/Activity Log review',
          'Encryption, key management and secret handling'
        ],
        'Review a sample cloud architecture and list its five biggest risks.')
    ]
  },
  {
    slug: 'data-science',
    code: 'E',
    title: 'Data Science and Data Analytics',
    tagline: 'Turn raw data into decisions people trust',
    description:
      'Analysis skills that employers actually use: spreadsheets, SQL, Python analysis, statistics and clear visual storytelling.',
    icon: 'chart',
    color: '#ec4899',
    courses: [
      c('Introduction to Data Science', 'beginner', 'free', 12,
        'The analyst workflow from question to recommendation.',
        [
          'Framing a question that data can actually answer',
          'Data types, sources and quality problems',
          'Descriptive analysis before modelling',
          'Communicating findings without overstating certainty'
        ],
        'Turn a vague business question into three measurable analysis questions.'),
      c('Microsoft Excel', 'beginner', 'free', 10,
        'The spreadsheet skills used in almost every office.',
        [
          'Clean tables, data types and formatting rules',
          'Formulas and functions: SUMIFS, XLOOKUP, IF logic',
          'Pivot tables for fast summaries',
          'Charts that communicate instead of decorate'
        ],
        'Build a pivot summary from a messy sales sheet.'),
      c('SQL', 'beginner', 'free', 14,
        'Querying relational data with confidence.',
        [
          'SELECT, WHERE and ORDER BY for precise extraction',
          'JOINs and how relationships shape results',
          'GROUP BY, aggregates and HAVING filters',
          'Subqueries, CTEs and readable complex queries'
        ],
        'Answer five business questions against a sample sales database.'),
      c('Python for Data Analysis', 'intermediate', 'professional', 20,
        'Pandas-based analysis that scales beyond spreadsheets.',
        [
          'Loading, inspecting and cleaning real datasets',
          'Filtering, grouping and merging with pandas',
          'Handling missing values and inconsistent types',
          'Reproducible notebooks and exportable results'
        ],
        'Clean a messy dataset and produce a grouped summary table.'),
      c('Data Visualisation', 'intermediate', 'professional', 14,
        'Choosing the right chart and making it honest.',
        [
          'Chart types and the question each one answers',
          'Axes, scales and avoiding misleading visuals',
          'Colour, labelling and accessibility',
          'Dashboards: hierarchy, focus and context'
        ],
        'Redesign a misleading chart and explain every change.'),
      c('Statistics Fundamentals', 'beginner', 'free', 12,
        'The statistics you need to avoid wrong conclusions.',
        [
          'Mean, median, spread and what each hides',
          'Sampling, bias and representativeness',
          'Correlation, causation and confounding',
          'Uncertainty, confidence and practical significance'
        ],
        'Identify the statistical error in three published claims.'),
      c('Business Intelligence', 'advanced', 'premium', 18,
        'Building reporting that a company runs on.',
        [
          'Metric definitions and a single source of truth',
          'Data models and star schemas for reporting',
          'Dashboard design for different audiences',
          'Refresh, access control and data quality monitoring'
        ],
        'Define five KPIs with exact formulas and owners.'),
      c('Data Management', 'intermediate', 'professional', 14,
        'Governing data as a long-term asset.',
        [
          'Data lifecycle: capture, storage, retention, deletion',
          'Quality dimensions and validation rules',
          'Privacy, consent and lawful handling of personal data',
          'Backups, access control and audit trails'
        ],
        'Write a data retention policy for a student records system.')
    ]
  },
  {
    slug: 'digital-design',
    code: 'F',
    title: 'Digital Design and Creative Technology',
    tagline: 'Design that communicates clearly and looks professional',
    description:
      'Visual craft grounded in usability: layout, colour, type, branding and motion, practised with real briefs.',
    icon: 'palette',
    color: '#f97316',
    courses: [
      c('Graphic Design', 'beginner', 'free', 12,
        'The principles behind design that looks intentional.',
        [
          'Hierarchy, contrast and alignment in real layouts',
          'Colour theory, palettes and accessible contrast',
          'Typography: typefaces, scale and spacing',
          'Grids and composition for print and screen'
        ],
        'Design a one-page event poster using a strict three-colour palette.'),
      c('UI/UX Design', 'intermediate', 'professional', 18,
        'Designing interfaces people can use without instructions.',
        [
          'User research basics: interviews, tasks and observation',
          'Information architecture and user flows',
          'Wireframes, prototypes and usability testing',
          'Accessibility, states and design handoff'
        ],
        'Prototype a three-screen enrolment flow and test it with two people.'),
      c('Website Design', 'beginner', 'free', 12,
        'Planning and building attractive, usable websites.',
        [
          'Content-first page planning and sitemaps',
          'Layout systems, spacing and responsive behaviour',
          'Navigation, calls to action and form design',
          'Performance, images and basic SEO structure'
        ],
        'Build a responsive landing page in the Web Development Lab.'),
      c('Digital Illustration', 'beginner', 'professional', 14,
        'Creating original visuals with digital tools.',
        [
          'Vector versus raster and when each is right',
          'Shape, value and light for readable illustrations',
          'Layers, masks and non-destructive editing',
          'Exporting for web, print and social formats'
        ],
        'Create a simple flat illustration with a consistent palette.'),
      c('Branding and Identity', 'intermediate', 'professional', 14,
        'Building a coherent visual identity system.',
        [
          'Brand positioning and audience definition',
          'Logo design process from sketch to final mark',
          'Colour, type and imagery systems',
          'Brand guidelines that keep work consistent'
        ],
        'Create a mini brand guide: logo, palette, type and one application.'),
      c('Video Editing', 'beginner', 'free', 12,
        'Editing footage into something watchable.',
        [
          'Timeline basics, cuts and pacing',
          'Audio first: levels, noise and music balance',
          'Titles, captions and accessibility',
          'Export settings for each platform'
        ],
        'Edit a 60-second clip with clean audio and captions.'),
      c('Animation Fundamentals', 'intermediate', 'professional', 16,
        'Motion that supports understanding.',
        [
          'Timing, easing and the illusion of weight',
          'Keyframes, interpolation and simple rigging',
          'Micro-interactions for interfaces',
          'Motion accessibility and reduced-motion support'
        ],
        'Animate a loading state and a button confirmation.'),
      c('Digital Content Creation', 'beginner', 'free', 10,
        'Planning and producing content that gets used.',
        [
          'Audience, format and channel fit',
          'Content calendars and repurposing',
          'Writing for screens: scannable, specific, useful',
          'Measuring content performance honestly'
        ],
        'Plan a two-week content calendar with three formats.')
    ]
  },
  {
    slug: 'digital-business',
    code: 'G',
    title: 'Digital Business and Professional Skills',
    tagline: 'Skills that turn technical ability into income',
    description:
      'Marketing, e-commerce, project delivery and professional communication for people building digital careers.',
    icon: 'briefcase',
    color: '#14b8a6',
    courses: [
      c('Digital Marketing', 'beginner', 'free', 14,
        'Reaching the right people with a measurable message.',
        [
          'Audience, positioning and message-market fit',
          'Search, social and email fundamentals',
          'Landing pages and conversion basics',
          'Analytics, attribution and honest reporting'
        ],
        'Write a one-page marketing plan with one measurable goal.'),
      c('E-commerce', 'intermediate', 'professional', 16,
        'Selling products online end to end.',
        [
          'Catalogue, pricing and product content',
          'Checkout, payments and fraud basics',
          'Shipping, returns and customer service flows',
          'Conversion optimisation and retention'
        ],
        'Map the full order journey for an online store and find three drop-off risks.'),
      c('Online Business Development', 'intermediate', 'professional', 16,
        'Growing a digital business deliberately.',
        [
          'Value proposition and differentiation',
          'Partnerships, referrals and distribution',
          'Pricing models and unit economics',
          'Forecasting and simple financial planning'
        ],
        'Build a simple unit-economics model for a service business.'),
      c('Digital Entrepreneurship', 'advanced', 'premium', 18,
        'Turning an idea into a tested, viable business.',
        [
          'Problem validation before product building',
          'Minimum viable product and fast feedback loops',
          'Legal basics, contracts and intellectual property',
          'Funding options without giving away control'
        ],
        'Run a validation interview plan for your business idea.'),
      c('Project Management', 'intermediate', 'professional', 16,
        'Delivering work on time without chaos.',
        [
          'Scope, milestones and a workable plan',
          'Estimation, dependencies and buffers',
          'Stakeholder communication and status reporting',
          'Risk management and change control'
        ],
        'Write a project plan with milestones, risks and a status template.'),
      c('Digital Product Development', 'intermediate', 'professional', 18,
        'From idea to a shipped product.',
        [
          'Discovery, problem definition and success metrics',
          'Roadmaps, prioritisation and slicing work small',
          'Design, build, test and iterate',
          'Launch, feedback and lifecycle decisions'
        ],
        'Produce a product one-pager with metrics and a release slice.'),
      c('Professional Communication', 'beginner', 'free', 10,
        'Writing and speaking clearly at work.',
        [
          'Structure: conclusion first, then supporting detail',
          'Email, chat and documentation etiquette',
          'Meetings: agendas, decisions and follow-ups',
          'Difficult conversations and giving feedback'
        ],
        'Rewrite a rambling email into a clear, short request.'),
      c('Remote Work Skills', 'beginner', 'free', 8,
        'Working effectively outside an office.',
        [
          'Async communication and written clarity',
          'Time blocking, focus and boundaries',
          'Remote collaboration tools and etiquette',
          'Security basics for remote work'
        ],
        'Design your own remote working week with focus blocks.'),
      c('Freelancing', 'beginner', 'free', 10,
        'Selling your skills independently.',
        [
          'Choosing a service and a target client',
          'Proposals, scoping and pricing your work',
          'Contracts, deposits and payment terms',
          'Portfolio, testimonials and repeat clients'
        ],
        'Write a client proposal for a small project with clear scope.')
    ]
  },
  {
    slug: 'computer-fundamentals',
    code: 'H',
    title: 'Computer Fundamentals',
    tagline: 'Confident, safe use of everyday technology',
    description:
      'The starting point for absolute beginners: hardware, software, operating systems, office tools, digital safety and troubleshooting.',
    icon: 'laptop',
    color: '#64748b',
    courses: [
      c('Introduction to Computers', 'beginner', 'free', 8,
        'What the parts of a computer do and how they work together.',
        [
          'Input, processing, storage and output',
          'Files, folders and organising your work',
          'Accounts, passwords and signing in safely',
          'Everyday care and safe shutdown habits'
        ],
        'Create an organised folder structure and save a document in it.'),
      c('Computer Hardware', 'beginner', 'free', 10,
        'Understanding the physical machine.',
        [
          'CPU, memory and storage: what affects speed',
          'Motherboards, ports and peripherals',
          'Safe handling and basic component replacement',
          'Choosing hardware that fits the job and budget'
        ],
        'Compare two laptop specifications and recommend one for a student.'),
      c('Computer Software', 'beginner', 'free', 8,
        'Installing and managing the programs you need.',
        [
          'Operating systems versus applications',
          'Safe installation from official sources',
          'Updates, licensing and free alternatives',
          'Removing unwanted software and toolbars'
        ],
        'Plan a safe software setup for a new laptop.'),
      c('Operating Systems', 'beginner', 'free', 10,
        'Getting comfortable with Windows, macOS, Linux and mobile systems.',
        [
          'Desktop, files and settings basics',
          'Users, permissions and shared devices',
          'Storage, backups and recovery options',
          'Accessibility settings that help every user'
        ],
        'Configure a device for a shared household with separate accounts.'),
      c('Microsoft Office', 'beginner', 'free', 12,
        'Documents, spreadsheets and presentations that look professional.',
        [
          'Word: styles, structure and clean formatting',
          'Excel: formulas, tables and simple charts',
          'PowerPoint: clear slides and readable design',
          'Sharing, comments and exporting to PDF'
        ],
        'Produce a formatted report with a table and a chart.'),
      c('Internet and Digital Literacy', 'beginner', 'free', 8,
        'Using the internet competently and critically.',
        [
          'Browsers, tabs, bookmarks and downloads',
          'Search techniques that find reliable answers',
          'Judging source quality and spotting misinformation',
          'Email, accounts and online forms'
        ],
        'Evaluate three websites on the same topic and rank their reliability.'),
      c('Computer Maintenance', 'beginner', 'free', 10,
        'Keeping devices fast and healthy.',
        [
          'Updates, drivers and disk space management',
          'Cleaning, cooling and physical care',
          'Backups that you have actually tested',
          'Battery and performance habits'
        ],
        'Write a monthly maintenance checklist for a laptop.'),
      c('Digital Safety', 'beginner', 'free', 8,
        'Protecting yourself and your family online.',
        [
          'Strong passwords and password managers',
          'Recognising phishing, scams and fake support calls',
          'Privacy settings and what you share',
          'What to do if an account is compromised'
        ],
        'Audit your own password habits and fix the weakest three.'),
      c('Troubleshooting', 'beginner', 'free', 10,
        'Solving common computer problems calmly.',
        [
          'A repeatable diagnostic method',
          'Common fixes: restart, cables, updates, storage',
          'Reading error messages and searching effectively',
          'When to stop and ask for expert help'
        ],
        'Diagnose three common faults from symptom descriptions.')
    ]
  },
  {
    slug: 'ai-creation-studio',
    code: 'I',
    title: 'AI Creation Studio',
    tagline: 'Describe what you want to build and build it',
    description:
      'A project department: students describe a digital product in ordinary language and are guided through planning, designing, building and testing it, with honest limits when something cannot be executed here.',
    icon: 'sparkles',
    color: '#6366f1',
    courses: [
      c('Website Creation Studio', 'beginner', 'free', 12,
        'Plan, write and build a real website with AI guidance.',
        [
          'Turning a goal into pages, sections and content',
          'Writing structure and copy before styling',
          'Building and previewing pages in the Web Development Lab',
          'Checking mobile layout, accessibility and speed'
        ],
        'Build and preview a three-page website for a small business.'),
      c('AI Assistant Builder Studio', 'intermediate', 'professional', 14,
        'Create an assistant for a specific job.',
        [
          'Defining the assistant purpose, users and boundaries',
          'Writing the system instructions and refusal rules',
          'Testing with realistic conversations',
          'Deciding what must be checked by a human'
        ],
        'Write the instruction set for an assistant and test five prompts.'),
      c('Brand and Graphic Studio', 'beginner', 'free', 10,
        'Create a complete visual identity for a project.',
        [
          'Collecting references and defining a direction',
          'Logo, palette and typography decisions',
          'Applying the identity to social and web formats',
          'Producing a simple brand guide'
        ],
        'Produce a brand board with palette, type and two applications.'),
      c('Digital Document and Content Studio', 'beginner', 'free', 10,
        'Produce professional documents and content at speed.',
        [
          'Structuring reports, proposals and guides',
          'Generating and verifying AI-assisted drafts',
          'Formatting for print and screen',
          'Proofreading, tone and factual checking'
        ],
        'Produce a two-page proposal with a verified facts section.')
    ]
  }
]

/** Hand-written assessment questions for flagship courses. */
export const QUESTION_BANK = {
  'introduction-to-cybersecurity': [
    {
      type: 'mcq',
      prompt: 'Which statement best describes the "integrity" part of the CIA triad?',
      options: [
        'Data is available to authorised users when they need it',
        'Data has not been altered or tampered with by unauthorised parties',
        'Only authorised people can read the data',
        'The data is backed up every night'
      ],
      correct: 1,
      explanation:
        'Integrity means data is accurate and unaltered. Confidentiality is about who can read data, availability is about access when needed.'
    },
    {
      type: 'mcq',
      prompt: 'A staff member receives an email asking them to "confirm your password" from a lookalike domain. This is best classified as:',
      options: ['Ransomware', 'Phishing', 'Denial of service', 'Insider threat'],
      correct: 1,
      explanation: 'Phishing uses deceptive messages to trick people into revealing credentials or running malicious content.'
    },
    {
      type: 'truefalse',
      prompt: 'Defence in depth means relying on a single strong control, such as a firewall, for all protection.',
      correct: false,
      explanation:
        'Defence in depth layers multiple independent controls so a single failure does not compromise everything.'
    },
    {
      type: 'truefalse',
      prompt: 'Security testing is only legitimate when it is explicitly authorised and limited to agreed scope.',
      correct: true,
      explanation: 'Unauthorised testing of systems you do not own is a criminal offence in most countries, regardless of intent.'
    },
    {
      type: 'written',
      prompt: 'Explain, in your own words, why least privilege reduces the impact of an account compromise. Give one concrete example.',
      keywords: ['least privilege', 'permissions', 'access', 'impact', 'example', 'limited'],
      explanation:
        'Least privilege limits each account to the permissions it needs, so a compromised account exposes far less data and fewer actions.'
    }
  ],
  'ethical-hacking': [
    {
      type: 'mcq',
      prompt: 'What must exist before any reconnaissance or testing begins?',
      options: [
        'A vulnerability scanner licence',
        'Written authorisation and a defined scope',
        'A public disclosure plan',
        'A completed report'
      ],
      correct: 1,
      explanation: 'Written authorisation and scope protect both the tester and the client; testing without them is unauthorised access.'
    },
    {
      type: 'mcq',
      prompt: 'Broken access control allows an attacker to:',
      options: [
        'Encrypt files for ransom',
        'Perform actions or read data outside their permitted role',
        'Send large volumes of traffic',
        'Guess passwords faster'
      ],
      correct: 1,
      explanation: 'Access control failures let a user reach objects or functions that their role should not permit.'
    },
    {
      type: 'truefalse',
      prompt: 'A finding is only useful to a client if it can be reproduced with clear steps and evidence.',
      correct: true,
      explanation: 'Reproducible steps, evidence and impact let engineers fix the issue quickly and confirm the fix.'
    },
    {
      type: 'written',
      prompt: 'Describe how you would structure a professional penetration test report, listing its main sections.',
      keywords: ['summary', 'scope', 'findings', 'risk', 'remediation', 'evidence', 'methodology'],
      explanation:
        'A good report has an executive summary, scope and methodology, findings with evidence and risk ratings, and remediation guidance.'
    }
  ],
  'introduction-to-artificial-intelligence': [
    {
      type: 'mcq',
      prompt: 'What distinguishes machine learning from traditional rule-based programming?',
      options: [
        'Machine learning never makes mistakes',
        'The system learns patterns from data instead of following only explicit rules',
        'Machine learning does not need data',
        'Machine learning only works for text'
      ],
      correct: 1,
      explanation: 'Machine learning infers patterns from examples, so behaviour depends on the training data rather than hand-written rules alone.'
    },
    {
      type: 'mcq',
      prompt: 'A "hallucination" in generative AI means the model:',
      options: [
        'Produces confident but incorrect information',
        'Refuses to answer a question',
        'Runs out of memory',
        'Repeats the prompt back'
      ],
      correct: 0,
      explanation: 'Hallucination is fluent, confident output that is factually wrong or invented.'
    },
    {
      type: 'truefalse',
      prompt: 'AI output should be verified before it is used for decisions that affect people.',
      correct: true,
      explanation: 'Models can be wrong, outdated or biased; human verification is part of responsible use.'
    },
    {
      type: 'written',
      prompt: 'Describe one task in your own field where AI would help and one where it would be risky. Explain your reasoning.',
      keywords: ['task', 'risk', 'accuracy', 'human', 'review', 'data'],
      explanation: 'Strong answers identify the volume or pattern-matching benefit and the specific consequence of an error.'
    }
  ],
  'generative-ai': [
    {
      type: 'mcq',
      prompt: 'Why can generative models produce fluent but incorrect answers?',
      options: [
        'They copy answers from a database of verified facts',
        'They predict likely text rather than verify truth',
        'They only work in English',
        'They are limited to short answers'
      ],
      correct: 1,
      explanation: 'The model optimises for plausible continuation, not factual accuracy, so verification is the user\'s responsibility.'
    },
    {
      type: 'mcq',
      prompt: 'Which practice most improves the reliability of generated content?',
      options: [
        'Asking the same question repeatedly until you like the answer',
        'Providing clear constraints and checking output against sources',
        'Using the longest possible prompt',
        'Removing all context'
      ],
      correct: 1,
      explanation: 'Specific constraints plus verification against real sources is what makes generated content dependable.'
    },
    {
      type: 'truefalse',
      prompt: 'Generated text can be published without review if it reads well.',
      correct: false,
      explanation: 'Fluency is not accuracy. Review, fact-checking and editing are always required before publication.'
    },
    {
      type: 'written',
      prompt: 'Write a short prompt for a real task and list the constraints you added and why.',
      keywords: ['prompt', 'constraint', 'format', 'audience', 'example'],
      explanation: 'Effective prompts state role, task, audience, constraints and the required output format.'
    }
  ],
  'prompt-engineering': [
    {
      type: 'mcq',
      prompt: 'Which element is most often missing from weak prompts?',
      options: [
        'A polite greeting',
        'A clear description of the desired output and constraints',
        'A long introduction',
        'Emoji'
      ],
      correct: 1,
      explanation: 'Precise task, context, constraints and output format give the model enough to work with.'
    },
    {
      type: 'mcq',
      prompt: 'Few-shot prompting means:',
      options: [
        'Asking the model to answer very quickly',
        'Including a small number of examples in the prompt',
        'Using several different models',
        'Limiting the answer to one sentence'
      ],
      correct: 1,
      explanation: 'Few-shot prompting shows the model example input/output pairs so it can match the pattern.'
    },
    {
      type: 'truefalse',
      prompt: 'Prompts should be tested on several inputs before being used in production.',
      correct: true,
      explanation: 'A prompt that works on one example often fails on others; systematic testing reveals that early.'
    },
    {
      type: 'written',
      prompt: 'Rewrite this vague instruction into a strong prompt: "Write something about cybersecurity for our website."',
      keywords: ['audience', 'format', 'length', 'tone', 'topic', 'call to action'],
      explanation: 'A strong rewrite specifies audience, purpose, structure, length, tone and what the reader should do next.'
    }
  ],
  python: [
    {
      type: 'mcq',
      prompt: 'What does this print?\n\nvalues = [1, 2, 3]\nprint(len(values) + values[0])',
      options: ['3', '4', '6', 'Error'],
      correct: 1,
      explanation: 'len(values) is 3 and values[0] is 1, so the result is 4.'
    },
    {
      type: 'mcq',
      prompt: 'Which structure is best for storing key-value pairs such as a student record?',
      options: ['list', 'dict', 'tuple', 'set'],
      correct: 1,
      explanation: 'A dict maps unique keys to values, which is ideal for named fields.'
    },
    {
      type: 'truefalse',
      prompt: 'In Python, indentation is only a style preference and does not change program behaviour.',
      correct: false,
      explanation: 'Indentation defines code blocks in Python; wrong indentation changes or breaks the logic.'
    },
    {
      type: 'code',
      prompt: 'Write a function `count_words(text)` that returns a dictionary of word frequencies, ignoring case.',
      keywords: ['def', 'split', 'lower', 'dict', 'return'],
      explanation:
        'A typical solution lowercases the text, splits it into words, then increments a dictionary counter for each word.'
    }
  ],
  javascript: [
    {
      type: 'mcq',
      prompt: 'What is the output of `console.log(typeof [])` in JavaScript?',
      options: ['"array"', '"object"', '"list"', '"undefined"'],
      correct: 1,
      explanation: 'Arrays are objects in JavaScript, so typeof returns "object"; use Array.isArray() to test for arrays.'
    },
    {
      type: 'mcq',
      prompt: 'Which keyword creates a block-scoped variable that cannot be reassigned?',
      options: ['var', 'let', 'const', 'static'],
      correct: 2,
      explanation: 'const is block-scoped and cannot be reassigned (though object contents can still change).'
    },
    {
      type: 'truefalse',
      prompt: '`==` and `===` behave identically in every comparison.',
      correct: false,
      explanation: '== performs type coercion, === compares value and type, so results can differ.'
    },
    {
      type: 'code',
      prompt: 'Write a function that takes an array of numbers and returns a new array containing only the even numbers.',
      keywords: ['filter', 'return', '%', 'function', 'arrow'],
      explanation: 'The idiomatic solution uses filter with a modulo check: numbers.filter(n => n % 2 === 0).'
    }
  ],
  'computer-networking': [
    {
      type: 'mcq',
      prompt: 'Which address range is private and commonly used in home networks?',
      options: ['8.8.8.0/24', '192.168.0.0/16', '203.0.113.0/24', '1.1.1.0/24'],
      correct: 1,
      explanation: '192.168.0.0/16 is one of the RFC 1918 private ranges, along with 10.0.0.0/8 and 172.16.0.0/12.'
    },
    {
      type: 'mcq',
      prompt: 'What does DNS do?',
      options: [
        'Assigns IP addresses automatically',
        'Translates domain names into IP addresses',
        'Encrypts web traffic',
        'Routes packets between networks'
      ],
      correct: 1,
      explanation: 'DNS resolves human-readable names to IP addresses. DHCP assigns addresses; routing moves packets.'
    },
    {
      type: 'truefalse',
      prompt: 'A /24 subnet contains 256 total IPv4 addresses, of which 254 are typically usable for hosts.',
      correct: true,
      explanation: 'A /24 has 256 addresses; the network and broadcast addresses are not assignable, leaving 254.'
    },
    {
      type: 'written',
      prompt: 'A user can reach websites by IP address but not by domain name. Explain the most likely cause and how you would confirm it.',
      keywords: ['dns', 'resolve', 'server', 'ping', 'nslookup', 'configuration'],
      explanation: 'This points to DNS resolution failure: test with a lookup tool, check the configured DNS servers and connectivity to them.'
    }
  ],
  sql: [
    {
      type: 'mcq',
      prompt: 'Which clause filters rows before grouping?',
      options: ['HAVING', 'WHERE', 'ORDER BY', 'LIMIT'],
      correct: 1,
      explanation: 'WHERE filters individual rows; HAVING filters aggregated groups.'
    },
    {
      type: 'mcq',
      prompt: 'An INNER JOIN returns:',
      options: [
        'All rows from both tables',
        'Only rows with matching keys in both tables',
        'Only rows from the left table',
        'Rows that match no keys'
      ],
      correct: 1,
      explanation: 'INNER JOIN keeps only the rows where the join condition matches in both tables.'
    },
    {
      type: 'truefalse',
      prompt: 'A primary key may contain duplicate values.',
      correct: false,
      explanation: 'A primary key uniquely identifies each row, so duplicates are not allowed.'
    },
    {
      type: 'code',
      prompt: 'Write a query that returns each department name with the number of courses it has, ordered by count descending.',
      keywords: ['select', 'join', 'group by', 'count', 'order by'],
      explanation:
        'Join departments to courses, GROUP BY the department name, COUNT the courses, then ORDER BY the count DESC.'
    }
  ],
  'ui-ux-design': [
    {
      type: 'mcq',
      prompt: 'What is the main purpose of a usability test?',
      options: [
        'To prove the design is beautiful',
        'To observe real people attempting real tasks and find where they struggle',
        'To collect as many opinions as possible',
        'To replace accessibility work'
      ],
      correct: 1,
      explanation: 'Usability testing reveals real friction by watching people attempt tasks, not by asking whether they like it.'
    },
    {
      type: 'mcq',
      prompt: 'Which practice most improves accessibility of form fields?',
      options: [
        'Using placeholder text as the only label',
        'A persistent visible label linked to the input',
        'Removing focus outlines',
        'Using colour alone to indicate errors'
      ],
      correct: 1,
      explanation: 'Persistent, programmatically linked labels are read by assistive technology and remain visible while typing.'
    },
    {
      type: 'truefalse',
      prompt: 'Designing for mobile first usually helps simplify the desktop layout too.',
      correct: true,
      explanation: 'Starting from the tightest constraints forces clear prioritisation of content and actions.'
    },
    {
      type: 'written',
      prompt: 'Describe the steps you would follow to design an enrolment flow for a school website.',
      keywords: ['research', 'flow', 'wireframe', 'prototype', 'test', 'accessibility'],
      explanation:
        'Research user needs, map the flow, wireframe, prototype, test with real users, then iterate and check accessibility.'
    }
  ],
  'digital-marketing': [
    {
      type: 'mcq',
      prompt: 'Which metric best measures whether a landing page persuades visitors to act?',
      options: ['Impressions', 'Conversion rate', 'Bounce count', 'Page weight'],
      correct: 1,
      explanation: 'Conversion rate is the share of visitors who complete the desired action.'
    },
    {
      type: 'mcq',
      prompt: 'A clear value proposition should state:',
      options: [
        'Everything the business does',
        'Who the product is for, what it does and why it is better',
        'The company founding date',
        'A list of features only'
      ],
      correct: 1,
      explanation: 'Audience, benefit and differentiation make a value proposition useful.'
    },
    {
      type: 'truefalse',
      prompt: 'Attribution is always exact, so reported channel performance can be trusted without caveats.',
      correct: false,
      explanation: 'Attribution is imperfect, especially across devices and privacy restrictions; results should be interpreted with caveats.'
    },
    {
      type: 'written',
      prompt: 'Draft a one-sentence value proposition for a course you would sell online.',
      keywords: ['for', 'helps', 'so that', 'audience', 'benefit'],
      explanation: 'A strong proposition names the audience, the benefit and the differentiator in one sentence.'
    }
  ],
  'introduction-to-computers': [
    {
      type: 'mcq',
      prompt: 'Which component performs the calculations in a computer?',
      options: ['RAM', 'CPU', 'SSD', 'Monitor'],
      correct: 1,
      explanation: 'The CPU executes instructions; RAM holds working data and the SSD stores files.'
    },
    {
      type: 'mcq',
      prompt: 'What happens to files stored on a computer when the power is switched off?',
      options: [
        'They are deleted',
        'They remain on the storage drive',
        'They move to RAM',
        'They become read-only'
      ],
      correct: 1,
      explanation: 'Permanent storage keeps files; RAM is cleared when power is lost.'
    },
    {
      type: 'truefalse',
      prompt: 'A folder can contain other folders.',
      correct: true,
      explanation: 'Folders nest, which is how you build an organised file structure.'
    },
    {
      type: 'written',
      prompt: 'Describe how you would organise your files for a course you are studying.',
      keywords: ['folder', 'name', 'backup', 'organise', 'date'],
      explanation: 'A clear structure with consistent naming and a backup habit keeps work findable and safe.'
    }
  ]
}
