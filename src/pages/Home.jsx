import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/store.jsx'
import { useI18n } from '../lib/i18n.jsx'
import { Badge, ErrorNote, Icon, Loading, Progress, SectionHeading, formatDate, levelTone, tierTone, useApi, useDocumentTitle } from '../components/ui.jsx'
import { Aurora, PhotoTile, Reveal, SmartImage } from '../components/Backdrop.jsx'
import { img } from '../lib/visuals.js'

const LAB_TEASERS = [
  { icon: 'shield', title: 'Cybersecurity Lab', text: 'Password audits, phishing triage, incident response and SQL investigation — all simulated and defensive.' },
  { icon: 'terminal', title: 'Programming & Web Labs', text: 'Write and run JavaScript in a sandbox, fix broken code and get an automated review of your page.' },
  { icon: 'brain', title: 'AI Development Lab', text: 'Practise prompt engineering with a real scoring rubric and build structured assistant projects.' }
]

export default function Home() {
  const { t } = useI18n()
  const { user, settings } = useAuth()
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const departments = useApi('/public/departments')
  const courses = useApi('/public/courses?limit=6')
  const announcements = useApi('/public/announcements')
  const gatherings = useApi('/community/events?scope=upcoming')
  useDocumentTitle(t('home.title'))

  const submit = (event) => {
    event.preventDefault()
    navigate(`/courses?search=${encodeURIComponent(search.trim())}`)
  }

  const departmentList = departments.data?.departments ?? []
  const courseList = courses.data?.courses ?? []
  const noticeList = announcements.data?.announcements ?? []
  const gatheringList = (gatherings.data?.events ?? []).slice(0, 3)

  return (
    <div className="pb-20">
      {/* ---------------------------------------------------------------- hero */}
      <section className="relative overflow-hidden bg-ink-950 text-white">
        <SmartImage
          src={img('learners', 1800)}
          alt=""
          className="absolute inset-0 h-full w-full"
          imgClassName="h-full w-full object-cover object-center opacity-40"
          loading="eager"
          seed={4}
        />
        <div className="absolute inset-0 bg-gradient-to-br from-ink-950 via-ink-950/90 to-ink-900/70" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_78%_18%,rgba(124,58,237,0.45),transparent_55%),radial-gradient(circle_at_12%_82%,rgba(20,184,138,0.35),transparent_55%)]" />
        <Aurora variant="mixed" className="opacity-60" />
        <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-ivory-100 to-transparent" />
        <div className="container-page relative grid gap-12 py-16 lg:grid-cols-[1.15fr_0.85fr] lg:py-24">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-brand-200">
              <Icon name="globe" className="h-4 w-4" />
              {t('home.badge')}
            </span>
            <h1 className="mt-6 max-w-2xl font-display text-4xl font-semibold leading-[1.05] tracking-tight text-white sm:text-5xl lg:text-[3.5rem]">
              {settings.platformName}
              <span className="mt-2 block bg-gradient-to-r from-brand-300 via-gold-200 to-accent-200 bg-clip-text text-transparent">
                {settings.platformSubtitle}
              </span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-300">{t('home.lead')}</p>

            <div className="mt-8 flex flex-wrap gap-3">
              <Link to={user ? '/ai-teacher' : '/register'} className="btn-primary !px-6 !py-3 text-base shadow-lg shadow-brand-900/40">
                <Icon name="sparkles" className="h-5 w-5" />
                {t('home.ctaAi')}
              </Link>
              <Link to="/departments" className="btn !border !border-white/20 !bg-white/10 !px-6 !py-3 text-base text-white hover:!bg-white/15">
                {t('home.ctaDepartments')}
              </Link>
            </div>

            <form onSubmit={submit} className="mt-8 flex max-w-xl items-center gap-2 rounded-2xl border border-white/15 bg-white/10 p-2 backdrop-blur">
              <Icon name="search" className="ml-2 h-5 w-5 shrink-0 text-slate-300" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={t('home.searchPlaceholder')}
                aria-label={t('home.searchPlaceholder')}
                className="min-w-0 flex-1 bg-transparent px-1 py-2 text-sm text-white placeholder:text-slate-400 focus:outline-none"
              />
              <button type="submit" className="btn-primary shrink-0 !px-4">
                {t('home.search')}
              </button>
            </form>

            <dl className="mt-10 grid max-w-xl grid-cols-3 gap-4 border-t border-white/10 pt-6">
              {[
                { value: departmentList.length || 9, label: t('home.statDepartments') },
                { value: courses.data?.total ?? courseList.length, label: t('home.statCourses') },
                { value: '5', label: t('home.statLanguages') }
              ].map((item) => (
                <div key={item.label}>
                  <dt className="text-2xl font-bold text-white">{item.value}</dt>
                  <dd className="mt-0.5 text-xs font-medium uppercase tracking-wide text-slate-400">{item.label}</dd>
                </div>
              ))}
            </dl>
          </div>

          {/* AI teacher panel */}
          <div className="relative rounded-3xl border border-white/15 bg-white/[0.07] p-5 backdrop-blur">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-500 text-ink-950">
                <Icon name="brain" className="h-6 w-6" />
              </span>
              <div>
                <p className="text-sm font-bold text-white">{t('home.aiPanelTitle')}</p>
                <p className="text-xs text-slate-400">{t('home.aiPanelSubtitle')}</p>
              </div>
              <span className="ml-auto h-2 w-2 animate-pulse rounded-full bg-brand-400" />
            </div>
            <div className="mt-4 space-y-2.5">
              <div className="rounded-2xl rounded-tl-sm bg-white/10 px-4 py-3 text-sm text-slate-100">{t('home.aiSampleStudent')}</div>
              <div className="rounded-2xl rounded-tr-sm bg-brand-500/15 px-4 py-3 text-sm leading-relaxed text-brand-50">
                {t('home.aiSampleTeacher')}
              </div>
            </div>
            <ul className="mt-4 space-y-2 text-xs text-slate-300">
              {['home.aiFeature1', 'home.aiFeature2', 'home.aiFeature3'].map((key) => (
                <li key={key} className="flex items-start gap-2">
                  <Icon name="check" className="mt-0.5 h-4 w-4 shrink-0 text-brand-400" />
                  <span>{t(key)}</span>
                </li>
              ))}
            </ul>
            <Link to={user ? '/ai-teacher' : '/register'} className="btn mt-5 w-full !bg-white !text-ink-900 hover:!bg-slate-100">
              {t('home.aiPanelCta')}
              <Icon name="arrow" className="h-4 w-4" />
            </Link>
            <p className="mt-3 text-center text-[11px] leading-relaxed text-slate-400">{t('home.aiHonesty')}</p>
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------- departments */}
      <section className="container-page mt-16">
        <SectionHeading
          eyebrow={t('home.departmentsEyebrow')}
          title={t('home.departmentsTitle')}
          action={
            <Link to="/departments" className="btn-outline">
              {t('home.viewAll')}
              <Icon name="arrow" className="h-4 w-4" />
            </Link>
          }
        >
          {t('home.departmentsLead')}
        </SectionHeading>

        {departments.loading && <Loading />}
        <ErrorNote onRetry={() => departments.reload()}>{departments.error}</ErrorNote>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {departmentList.map((department) => (
            <Link
              key={department.slug}
              to={`/departments/${department.slug}`}
              className="card group flex flex-col gap-3 p-5 transition hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-md"
            >
              <div className="flex items-start justify-between gap-3">
                <span
                  className="flex h-11 w-11 items-center justify-center rounded-2xl text-white"
                  style={{ backgroundColor: department.color || '#0d9673' }}
                >
                  <Icon name={department.icon} className="h-5 w-5" />
                </span>
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{department.code}</span>
              </div>
              <div>
                <h3 className="text-base font-bold leading-snug group-hover:text-brand-700">{department.title}</h3>
                <p className="mt-1.5 line-clamp-2 text-sm text-slate-600">{department.tagline}</p>
              </div>
              <div className="mt-auto flex items-center gap-3 pt-2 text-xs font-semibold text-slate-500">
                <span>{t('home.courseCount', { count: department.courseCount })}</span>
                <span className="h-1 w-1 rounded-full bg-slate-300" />
                <span className="text-brand-700">{t('home.freeCount', { count: department.freeCourseCount })}</span>
                <Icon name="arrow" className="ml-auto h-4 w-4 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-brand-600" />
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* -------------------------------------------------------------- courses */}
      <section className="container-page mt-16">
        <SectionHeading
          eyebrow={t('home.coursesEyebrow')}
          title={t('home.coursesTitle')}
          action={
            <Link to="/courses" className="btn-outline">
              {t('home.browseCourses')}
              <Icon name="arrow" className="h-4 w-4" />
            </Link>
          }
        >
          {t('home.coursesLead')}
        </SectionHeading>

        {courses.loading && <Loading />}
        <ErrorNote onRetry={() => courses.reload()}>{courses.error}</ErrorNote>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {courseList.map((course) => (
            <Link key={course.slug} to={`/courses/${course.slug}`} className="card flex flex-col p-5 transition hover:border-brand-300 hover:shadow-md">
              <div className="flex items-center gap-2">
                <Badge tone={tierTone(course.tier)}>{t(`tier.${course.tier}`)}</Badge>
                <Badge tone={levelTone(course.level)}>{t(`level.${course.level}`)}</Badge>
              </div>
              <h3 className="mt-3 text-base font-bold leading-snug">{course.title}</h3>
              <p className="mt-1 text-xs font-semibold" style={{ color: course.department?.color }}>
                {course.department?.title}
              </p>
              <p className="mt-2 line-clamp-3 flex-1 text-sm text-slate-600">{course.summary}</p>
              <div className="mt-4 flex items-center gap-3 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <Icon name="book" className="h-3.5 w-3.5" />
                  {t('course.lessons', { count: course.lessonCount })}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Icon name="clock" className="h-3.5 w-3.5" />
                  {t('course.hours', { count: course.durationHours })}
                </span>
              </div>
              {user && course.progress?.total > 0 && (
                <div className="mt-3">
                  <Progress value={course.progress.percent} />
                  <p className="mt-1 text-[11px] font-semibold text-slate-500">
                    {t('course.progressPercent', { percent: course.progress.percent })}
                  </p>
                </div>
              )}
            </Link>
          ))}
        </div>
      </section>

      {/* ----------------------------------------------------------------- labs */}
      <section className="container-page mt-16">
        <div className="rounded-3xl bg-ink-900 px-6 py-10 text-white sm:px-10">
          <div className="grid gap-8 lg:grid-cols-[1fr_1.4fr] lg:items-center">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-300">{t('home.labsEyebrow')}</p>
              <h2 className="mt-2 text-2xl font-bold text-white sm:text-3xl">{t('home.labsTitle')}</h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-300">{t('home.labsLead')}</p>
              <Link to="/labs" className="btn mt-6 !bg-brand-500 !text-ink-950 hover:!bg-brand-400">
                <Icon name="flask" className="h-4 w-4" />
                {t('home.labsCta')}
              </Link>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              {LAB_TEASERS.map((lab) => (
                <div key={lab.title} className="rounded-2xl border border-white/10 bg-white/[0.06] p-4">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-500/20 text-brand-300">
                    <Icon name={lab.icon} className="h-5 w-5" />
                  </span>
                  <h3 className="mt-3 text-sm font-bold text-white">{lab.title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-400">{lab.text}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------- human & community band */}
      <section className="container-page mt-16">
        <div className="grid items-center gap-8 lg:grid-cols-[1fr_1.05fr] lg:gap-12">
          <Reveal>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent-700">{t('home.humanEyebrow')}</p>
            <h2 className="mt-3 font-display text-3xl font-semibold leading-tight text-ink-900 sm:text-4xl">
              {t('home.humanTitle')}
            </h2>
            <p className="mt-4 text-base leading-relaxed text-slate-600">{t('home.humanLead')}</p>
            <div className="mt-6 flex flex-wrap gap-2">
              {['home.aiFeature1', 'home.aiFeature2', 'home.aiFeature3'].map((key) => (
                <span
                  key={key}
                  className="inline-flex items-center gap-1.5 rounded-full border border-accent-100 bg-white/70 px-3 py-1.5 text-xs font-semibold text-ink-700"
                >
                  <Icon name="check" className="h-3.5 w-3.5 text-brand-600" />
                  {t(key)}
                </span>
              ))}
            </div>
          </Reveal>

          <Reveal delay={80} className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {[
              { name: 'students', alt: 'Students learning together', className: 'col-span-2 h-44 sm:h-52' },
              { name: 'mentor', alt: 'An instructor mentoring a learner', className: 'h-44 sm:h-52' },
              { name: 'classroom', alt: 'An academy classroom', className: 'h-32' },
              { name: 'celebration', alt: 'Learners celebrating an achievement', className: 'h-32' },
              { name: 'aiChip', alt: 'Artificial intelligence hardware', className: 'h-32' }
            ].map((tile, index) => (
              <PhotoTile
                key={tile.name}
                name={tile.name}
                alt={tile.alt}
                seed={index + 6}
                className={`${tile.className} rounded-2xl shadow-lg shadow-ink-900/10`}
              />
            ))}
          </Reveal>
        </div>
      </section>

      {/* ------------------------------------------------------- gatherings band */}
      {gatheringList.length > 0 && (
        <section className="container-page mt-16">
          <SectionHeading
            eyebrow={t('home.communityEyebrow')}
            title={t('home.communityTitle')}
            action={
              <Link to="/community" className="btn-outline">
                {t('home.communityCta')}
                <Icon name="arrow" className="h-4 w-4" />
              </Link>
            }
          >
            {t('home.communityLead')}
          </SectionHeading>

          <div className="grid gap-4 md:grid-cols-3">
            {gatheringList.map((event, index) => (
              <Reveal key={event.id} delay={index * 60}>
                <Link
                  to={`/community/${event.slug}`}
                  className="card group flex h-full flex-col overflow-hidden p-0 transition duration-300 hover:-translate-y-1 hover:shadow-xl"
                >
                  <PhotoTile
                    name={index === 0 ? 'conference' : index === 1 ? 'workshop' : 'graduation'}
                    alt={event.title}
                    seed={index + 11}
                    className="h-36 w-full"
                  >
                    <div className="flex h-full items-start p-4">
                      <Badge tone="violet">{t(`community.kind.${event.kind}`)}</Badge>
                    </div>
                  </PhotoTile>
                  <div className="flex flex-1 flex-col p-5">
                    <h3 className="font-display text-base font-semibold leading-snug text-ink-900 group-hover:text-accent-700">
                      {event.title}
                    </h3>
                    <p className="mt-2 line-clamp-2 flex-1 text-sm text-slate-600">{event.summary}</p>
                    <span className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                      <Icon name="calendar" className="h-3.5 w-3.5" />
                      {formatDate(event.startsAt)}
                    </span>
                  </div>
                </Link>
              </Reveal>
            ))}
          </div>
        </section>
      )}

      {/* --------------------------------------------------------- announcements */}
      {noticeList.length > 0 && (
        <section className="container-page mt-16">
          <SectionHeading eyebrow={t('home.noticeEyebrow')} title={t('home.noticeTitle')} />
          <div className="grid gap-3 md:grid-cols-2">
            {noticeList.slice(0, 4).map((notice) => (
              <article key={notice.id} className="card p-5">
                <div className="flex items-center gap-2">
                  {notice.pinned ? <Badge tone="amber">{t('home.pinned')}</Badge> : null}
                  <span className="text-xs text-slate-500">{formatDate(notice.publishedAt || notice.createdAt)}</span>
                </div>
                <h3 className="mt-2 text-base font-bold">{notice.title}</h3>
                <p className="mt-1.5 line-clamp-3 text-sm text-slate-600">{notice.body}</p>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* --------------------------------------------------------------- verify */}
      <section className="container-page mt-16">
        <div className="card grid gap-6 p-6 sm:p-8 lg:grid-cols-[1.2fr_1fr] lg:items-center">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-600">{t('home.verifyEyebrow')}</p>
            <h2 className="mt-2 text-2xl font-bold">{t('home.verifyTitle')}</h2>
            <p className="mt-2 text-sm text-slate-600">{t('home.verifyLead')}</p>
            <p className="mt-3 rounded-xl bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-900">{t('home.accreditationNote')}</p>
          </div>
          <VerifyForm />
        </div>
      </section>

      {/* ----------------------------------------------------------------- cta */}
      <section className="container-page mt-16">
        <div className="card flex flex-col items-center gap-4 bg-gradient-to-br from-brand-50 to-white px-6 py-12 text-center">
          <h2 className="max-w-2xl text-2xl font-bold sm:text-3xl">{t('home.finalTitle')}</h2>
          <p className="max-w-xl text-sm text-slate-600">{t('home.finalLead')}</p>
          <div className="flex flex-wrap justify-center gap-3">
            <Link to={user ? '/dashboard' : '/register'} className="btn-primary !px-6 !py-3">
              {user ? t('home.goDashboard') : t('home.createAccount')}
            </Link>
            <Link to="/courses" className="btn-outline !px-6 !py-3">
              {t('home.browseCourses')}
            </Link>
          </div>
        </div>
      </section>
    </div>
  )
}

function VerifyForm() {
  const { t } = useI18n()
  const [code, setCode] = useState('')
  return (
    <form
      className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-5"
      onSubmit={(event) => {
        event.preventDefault()
        if (code.trim()) window.location.assign(`/verify/${encodeURIComponent(code.trim().toUpperCase())}`)
      }}
    >
      <label className="label !mb-0" htmlFor="verify-code">
        {t('home.verifyLabel')}
      </label>
      <input
        id="verify-code"
        className="input font-mono uppercase"
        value={code}
        onChange={(event) => setCode(event.target.value)}
        placeholder="GDS-XXXX-XXXX"
      />
      <button type="submit" className="btn-dark" disabled={!code.trim()}>
        {t('home.verifyButton')}
      </button>
    </form>
  )
}
