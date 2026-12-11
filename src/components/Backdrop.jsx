import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { img, routeBackdrop } from '../lib/visuals.js'

/* ============================================================================
   Visual building blocks
   ----------------------------------------------------------------------------
   SmartImage      photographic layer that degrades into designed digital art
   Aurora          layered light + mesh used behind dark sections
   RouteBackdrop   ambient, route-specific background for every page
   PageHero        editorial photographic banner with readable scrim
   PhotoTile       card imagery with a slow zoom on hover
   Reveal          scroll-triggered entrance (respects reduced motion)
   ========================================================================== */

/** Deterministic digital-art panel — always renders, no network needed. */
export function GeneratedArt({ seed = 0, className = '' }) {
  const angle = (seed * 47) % 360
  return (
    <span
      className={`absolute inset-0 block ${className}`}
      aria-hidden="true"
      style={{
        backgroundImage: `radial-gradient(circle at ${25 + (seed * 13) % 50}% ${20 + (seed * 7) % 40}%, rgba(124,77,243,0.55) 0%, transparent 55%),
          radial-gradient(circle at ${70 - (seed * 11) % 40}% ${75 - (seed * 5) % 35}%, rgba(18,177,137,0.5) 0%, transparent 58%),
          linear-gradient(${angle}deg, #081326 0%, #14294b 55%, #050b18 100%)`
      }}
    >
      <svg viewBox="0 0 200 120" className="h-full w-full opacity-[0.18]" preserveAspectRatio="xMidYMid slice">
        <g stroke="white" strokeWidth="0.35" fill="none">
          {Array.from({ length: 7 }).map((_, row) => (
            <path
              key={row}
              d={`M0 ${12 + row * 16} C 45 ${4 + row * 16}, 85 ${28 + row * 16}, 120 ${14 + row * 16} S 175 ${6 + row * 16}, 200 ${20 + row * 16}`}
            />
          ))}
        </g>
        <g fill="white">
          {Array.from({ length: 16 }).map((_, dot) => (
            <circle key={dot} cx={8 + ((dot * 29 + seed * 7) % 190)} cy={10 + ((dot * 17 + seed * 5) % 100)} r="0.9" />
          ))}
        </g>
      </svg>
    </span>
  )
}

/**
 * Photograph with a designed fallback. The art layer stays visible until the
 * image has actually loaded, so users never see a broken-image icon.
 */
export function SmartImage({
  src,
  alt = '',
  className = '',
  imgClassName = '',
  seed = 0,
  loading = 'lazy',
  sizes,
  children
}) {
  const [status, setStatus] = useState(src ? 'loading' : 'error')

  useEffect(() => {
    setStatus(src ? 'loading' : 'error')
  }, [src])

  return (
    <span className={`relative block overflow-hidden bg-ink-900 ${className}`}>
      {src && status !== 'error' ? (
        <img
          src={src}
          alt={alt}
          loading={loading}
          decoding="async"
          sizes={sizes}
          onLoad={() => setStatus('ready')}
          onError={() => setStatus('error')}
          className={`h-full w-full object-cover transition-[opacity,transform] duration-700 ease-out ${
            status === 'ready' ? 'opacity-100' : 'opacity-0'
          } ${imgClassName}`}
        />
      ) : null}
      {status !== 'ready' ? <GeneratedArt seed={seed} /> : null}
      {children}
    </span>
  )
}

/** Photograph looked up by catalogue name, with fallback art. */
export function Photo({ name, alt = '', className = '', imgClassName = '', width = 1200, seed = 0, ...rest }) {
  return (
    <SmartImage
      src={img(name, width)}
      alt={alt}
      className={className}
      imgClassName={imgClassName}
      seed={seed || (name ? name.length : 0)}
      {...rest}
    />
  )
}

/** Layered aurora light for dark panels. */
export function Aurora({ className = '', variant = 'violet' }) {
  const tints = {
    violet: 'from-accent-500/45 via-accent-700/25 to-transparent',
    teal: 'from-brand-400/40 via-brand-600/20 to-transparent',
    gold: 'from-gold-300/30 via-gold-500/15 to-transparent',
    mixed: 'from-accent-500/40 via-brand-500/25 to-transparent'
  }
  return (
    <div className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`} aria-hidden="true">
      <div className={`absolute -right-24 -top-32 h-[26rem] w-[26rem] rounded-full bg-gradient-to-br blur-3xl ${tints[variant] || tints.violet}`} />
      <div className="absolute -bottom-28 -left-20 h-[22rem] w-[22rem] rounded-full bg-gradient-to-tr from-brand-400/30 via-accent-500/20 to-transparent blur-3xl" />
      <div className="mesh-grid absolute inset-0" />
    </div>
  )
}

/**
 * Ambient page background. One mount in the shell gives every route its own
 * atmosphere without touching individual pages.
 */
export function RouteBackdrop() {
  const { pathname } = useLocation()
  const src = routeBackdrop(pathname)

  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-ivory-100" aria-hidden="true">
      <SmartImage src={src} className="absolute inset-0 h-full w-full" imgClassName="opacity-[0.13]" seed={pathname.length} loading="eager" />
      <div className="absolute inset-0 bg-gradient-to-b from-ivory-50/70 via-ivory-100/92 to-ivory-100" />
      <div className="absolute inset-x-0 top-0 h-[28rem] bg-[radial-gradient(ellipse_at_top,rgba(124,77,243,0.12),transparent_65%)]" />
      <div className="absolute inset-x-0 bottom-0 h-[24rem] bg-[radial-gradient(ellipse_at_bottom,rgba(18,177,137,0.12),transparent_65%)]" />
      <div className="mesh-grid-ink absolute inset-0 opacity-60" />
    </div>
  )
}

/** Scroll-reveal wrapper. Falls back to fully visible content. */
export function Reveal({ children, delay = 0, className = '', as: Tag = 'div' }) {
  const ref = useRef(null)
  const [shown, setShown] = useState(false)

  useEffect(() => {
    const node = ref.current
    if (!node || typeof IntersectionObserver === 'undefined') {
      setShown(true)
      return
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setShown(true)
            observer.unobserve(entry.target)
          }
        })
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.05 }
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  return (
    <Tag
      ref={ref}
      className={`reveal ${shown ? 'is-in' : ''} ${className}`}
      style={{ '--reveal-delay': `${delay}ms` }}
    >
      {children}
    </Tag>
  )
}

/**
 * Editorial photographic banner: human imagery + digital light, with a scrim
 * that keeps every word readable on top.
 */
export function PageHero({
  eyebrow,
  title,
  lead,
  image = 'collaboration',
  seed = 3,
  children,
  actions,
  breadcrumb,
  align = 'left',
  size = 'md',
  tone = 'violet',
  stats
}) {
  const pad = size === 'lg' ? 'py-20 sm:py-28' : size === 'sm' ? 'py-10 sm:py-14' : 'py-14 sm:py-20'

  return (
    <section className="photo-band relative overflow-hidden bg-ink-950 text-white">
      <Photo
        name={image}
        alt=""
        width={1600}
        seed={seed}
        loading="eager"
        className="photo-layer absolute inset-0 h-full w-full"
        imgClassName="opacity-80"
      />
      <Aurora variant={tone} className="opacity-70" />
      <div className={`photo-content container-page relative ${pad}`}>
        <div className={`max-w-3xl ${align === 'center' ? 'mx-auto text-center' : ''}`}>
          {breadcrumb ? <div className="mb-4 text-xs font-semibold text-white/60">{breadcrumb}</div> : null}
          {eyebrow ? (
            <p className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.18em] text-brand-200 backdrop-blur">
              {eyebrow}
            </p>
          ) : null}
          {title ? (
            <h1 className="mt-4 text-3xl font-semibold leading-[1.1] tracking-tight text-white sm:text-4xl lg:text-[2.9rem]">
              {title}
            </h1>
          ) : null}
          {lead ? <p className="mt-4 max-w-2xl text-sm leading-relaxed text-slate-200/90 sm:text-base">{lead}</p> : null}
          {actions ? <div className={`mt-7 flex flex-wrap gap-3 ${align === 'center' ? 'justify-center' : ''}`}>{actions}</div> : null}
          {children}
          {stats ? (
            <dl className={`mt-8 grid max-w-2xl gap-4 border-t border-white/15 pt-6 sm:grid-cols-3 ${align === 'center' ? 'mx-auto' : ''}`}>
              {stats.map((stat) => (
                <div key={stat.label}>
                  <dt className="font-display text-2xl font-semibold text-white">{stat.value}</dt>
                  <dd className="mt-0.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-300">{stat.label}</dd>
                </div>
              ))}
            </dl>
          ) : null}
        </div>
      </div>
    </section>
  )
}

/** Card image with hover zoom. */
export function PhotoTile({ name, src, alt = '', className = '', seed = 2, width = 900, overlay = true, children }) {
  return (
    <div className={`photo-tile relative ${className}`}>
      <SmartImage src={src || img(name, width)} alt={alt} seed={seed} className="absolute inset-0 h-full w-full" />
      {overlay ? <div className="absolute inset-0 bg-gradient-to-t from-ink-950/80 via-ink-950/25 to-transparent" /> : null}
      {children ? <div className="relative z-10 h-full">{children}</div> : null}
    </div>
  )
}
