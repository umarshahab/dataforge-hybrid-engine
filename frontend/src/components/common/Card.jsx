export function Card({ title, subtitle, actions, children, className = '', padding = 'p-5' }) {
  return (
    <section className={`rounded-xl border border-line bg-surface shadow-xs ${className}`}>
      {(title || actions) && (
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3.5">
          <div>
            {title && <h2 className="text-sm font-semibold text-fg">{title}</h2>}
            {subtitle && <p className="mt-0.5 text-xs text-muted">{subtitle}</p>}
          </div>
          {actions && <div className="flex items-center gap-2">{actions}</div>}
        </header>
      )}
      <div className={padding}>{children}</div>
    </section>
  )
}

export function MetricCard({ label, value, hint, icon, tone = 'brand' }) {
  const toneClasses = {
    brand: 'bg-brand-soft text-brand-text',
    ok: 'bg-ok-soft text-ok-text',
    warn: 'bg-warn-soft text-warn-text',
    bad: 'bg-bad-soft text-bad-text',
    info: 'bg-info-soft text-info-text',
  }

  return (
    <div className="rounded-xl border border-line bg-surface p-4 shadow-xs flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-xs font-medium text-muted truncate">{label}</p>
        <p className="mt-1.5 text-2xl font-bold tracking-tight text-fg tabular-nums">{value}</p>
        {hint && <p className="mt-1 text-xs text-muted truncate">{hint}</p>}
      </div>
      {icon && (
        <div className={`shrink-0 rounded-lg p-2.5 ${toneClasses[tone] || toneClasses.brand}`}>
          {icon}
        </div>
      )}
    </div>
  )
}
