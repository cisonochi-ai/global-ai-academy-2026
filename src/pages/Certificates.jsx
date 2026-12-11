import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../lib/api.js'
import { useI18n } from '../lib/i18n.jsx'
import { useAuth } from '../lib/store.jsx'
import { Badge, ErrorNote, Icon, Loading, Spinner, formatDate, useApi, useDocumentTitle } from '../components/ui.jsx'

export function Certificates() {
  const { t } = useI18n()
  const { data, loading, error, reload } = useApi('/certificates')
  useDocumentTitle(t('nav.certificates'))

  return (
    <div className="container-page py-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-700">{t('certificates.eyebrow')}</p>
          <h1 className="mt-1 text-3xl font-extrabold">{t('nav.certificates')}</h1>
          <p className="mt-1 text-sm text-slate-600">{t('certificates.lead')}</p>
        </div>
        <Link to="/verify" className="btn-outline">{t('nav.verify')}</Link>
      </div>

      {loading ? (
        <div className="py-16"><Loading /></div>
      ) : error ? (
        <ErrorNote onRetry={() => reload()}>{error}</ErrorNote>
      ) : data.certificates.length === 0 ? (
        <div className="card mt-6 p-8 text-center">
          <Icon name="cert" className="mx-auto h-9 w-9 text-slate-300" />
          <p className="mt-3 text-sm font-semibold">{t('dash.noCertificates')}</p>
          <Link to="/courses" className="btn-primary mt-4">{t('nav.courses')}</Link>
        </div>
      ) : (
        <ul className="mt-6 grid gap-4 sm:grid-cols-2">
          {data.certificates.map((certificate) => (
            <li key={certificate.code} className="card p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-bold">{certificate.courseTitle}</p>
                  <p className="mt-1 text-xs text-slate-500">{formatDate(certificate.issuedAt)}</p>
                </div>
                <Badge tone={certificate.status === 'issued' ? 'green' : 'rose'}>
                  {t(`certificate.status.${certificate.status}`)}
                </Badge>
              </div>
              <p className="mt-3 font-mono text-xs text-slate-500">{certificate.code}</p>
              {certificate.grade && <p className="mt-1 text-xs text-slate-600">{t('label.grade')}: {certificate.grade}</p>}
              <Link to={`/certificates/${certificate.code}`} className="btn-outline mt-4 w-full">
                {t('action.view')}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export function CertificateView() {
  const { code } = useParams()
  const { t } = useI18n()
  const { data, loading, error, reload } = useApi(`/certificates/${code}`)
  useDocumentTitle(t('nav.certificates'))

  if (loading) return <div className="container-page py-16"><Loading /></div>
  if (error) {
    return (
      <div className="container-page py-16">
        <ErrorNote onRetry={() => reload()}>{error}</ErrorNote>
        <Link to="/certificates" className="btn-outline mt-4">{t('nav.certificates')}</Link>
      </div>
    )
  }

  const certificate = data.certificate
  return (
    <div className="container-page max-w-3xl py-10">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link to="/certificates" className="btn-ghost">← {t('nav.certificates')}</Link>
        <div className="flex gap-2">
          <Link to={`/verify/${certificate.code}`} className="btn-outline">{t('nav.verify')}</Link>
          <button type="button" className="btn-primary" onClick={() => window.print()}>
            <Icon name="download" className="h-4 w-4" />
            {t('action.print')}
          </button>
        </div>
      </div>

      <article className="mt-4 rounded-3xl border-2 border-brand-200 bg-white p-8 shadow-sm sm:p-12">
        <div className="text-center">
          <p className="text-xs font-bold uppercase tracking-[0.3em] text-brand-700">{certificate.platform}</p>
          <h1 className="mt-2 text-2xl font-extrabold sm:text-3xl">{t('certificate.title')}</h1>
          <p className="mt-6 text-xs uppercase tracking-wide text-slate-500">{t('certificate.awardedTo')}</p>
          <p className="mt-1 text-2xl font-bold text-ink-900">{certificate.studentName}</p>
          <p className="mt-4 text-xs uppercase tracking-wide text-slate-500">{t('certificate.forCompleting')}</p>
          <p className="mt-1 text-lg font-semibold text-brand-800">{certificate.courseTitle}</p>
          {certificate.grade && <p className="mt-3 text-sm text-slate-600">{t('label.grade')}: {certificate.grade}</p>}
        </div>

        <div className="mt-8 grid gap-4 border-t border-slate-200 pt-6 text-sm sm:grid-cols-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t('label.certificateCode')}</p>
            <p className="mt-1 font-mono text-xs">{certificate.code}</p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t('verify.issuedOn')}</p>
            <p className="mt-1">{formatDate(certificate.issuedAt)}</p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t('label.signedBy')}</p>
            <p className="mt-1">{certificate.signatory}</p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t('label.status')}</p>
            <p className="mt-1">{t(`certificate.status.${certificate.status}`)}</p>
          </div>
        </div>
        <p className="mt-6 border-t border-slate-200 pt-4 text-[11px] leading-relaxed text-slate-500">
          {certificate.note || t('certificate.defaultNote')}
        </p>
      </article>
    </div>
  )
}

export function Verify() {
  const { code: routeCode } = useParams()
  const { t } = useI18n()
  const navigate = useNavigate()
  const [code, setCode] = useState(routeCode || '')
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useDocumentTitle(t('verify.title'))

  const lookup = async (value) => {
    const trimmed = String(value || '').trim()
    if (!trimmed) return
    setBusy(true)
    setError('')
    setResult(null)
    try {
      const data = await api(`/public/certificates/verify/${encodeURIComponent(trimmed)}`)
      setResult(data)
    } catch (err) {
      setError(err.status === 404 ? t('verify.invalid') : err.message)
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    if (routeCode) lookup(routeCode)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeCode])

  const submit = (event) => {
    event.preventDefault()
    navigate(`/verify/${encodeURIComponent(code.trim())}`, { replace: true })
    lookup(code)
  }

  return (
    <div className="container-page max-w-xl py-12">
      <div className="card p-6">
        <h1 className="text-2xl font-extrabold">{t('verify.title')}</h1>
        <p className="mt-1 text-sm text-slate-600">{t('verify.subtitle')}</p>
        <form onSubmit={submit} className="mt-5 flex flex-col gap-2 sm:flex-row">
          <input
            className="input"
            value={code}
            onChange={(event) => setCode(event.target.value)}
            placeholder={t('verify.placeholder')}
            aria-label={t('label.certificateCode')}
          />
          <button type="submit" className="btn-primary sm:w-auto" disabled={busy}>
            {busy ? <Spinner className="h-4 w-4" /> : <Icon name="search" className="h-4 w-4" />}
            {t('verify.button')}
          </button>
        </form>

        <ErrorNote>{error}</ErrorNote>

        {result && (
          <div className={`mt-5 rounded-2xl border p-5 ${result.valid ? 'border-emerald-200 bg-emerald-50' : 'border-rose-200 bg-rose-50'}`}>
            <div className="flex items-center gap-2">
              <Icon name={result.valid ? 'check' : 'close'} className={`h-5 w-5 ${result.valid ? 'text-emerald-600' : 'text-rose-600'}`} />
              <p className={`text-sm font-bold ${result.valid ? 'text-emerald-800' : 'text-rose-800'}`}>
                {result.valid ? t('verify.valid') : t('certificate.status.revoked')}
              </p>
            </div>
            <dl className="mt-3 space-y-1.5 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">{t('verify.issuedTo')}</dt>
                <dd className="font-semibold">{result.certificate.studentName}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">{t('label.course')}</dt>
                <dd className="text-right font-semibold">{result.certificate.courseTitle}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">{t('verify.issuedOn')}</dt>
                <dd className="font-semibold">{formatDate(result.certificate.issuedAt)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">{t('label.certificateCode')}</dt>
                <dd className="font-mono text-xs">{result.certificate.code}</dd>
              </div>
            </dl>
            <p className="mt-3 text-[11px] leading-relaxed text-slate-600">{result.certificate.note || t('certificate.defaultNote')}</p>
          </div>
        )}
      </div>
    </div>
  )
}
