import { Link } from 'react-router-dom'
import { useI18n } from '../lib/i18n.jsx'
import { Icon } from '../components/ui.jsx'

export default function NotFound() {
  const { t } = useI18n()
  return (
    <div className="container-page flex min-h-[60vh] flex-col items-center justify-center py-16 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
        <Icon name="search" className="h-7 w-7" />
      </span>
      <h1 className="mt-4 text-3xl font-extrabold">{t('notFound.title')}</h1>
      <p className="mt-2 max-w-md text-sm text-slate-600">{t('notFound.lead')}</p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link to="/" className="btn-primary">{t('notFound.home')}</Link>
        <Link to="/courses" className="btn-outline">{t('nav.courses')}</Link>
      </div>
    </div>
  )
}
