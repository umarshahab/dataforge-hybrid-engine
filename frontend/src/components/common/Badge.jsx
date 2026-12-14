export function Badge({ children, tone = 'neutral', className = '' }) {
  const tones = {
    neutral: 'bg-surface-2 text-muted border-line',
    brand: 'bg-brand-soft text-brand-text border-brand/20',
    ok: 'bg-ok-soft text-ok-text border-ok/25',
    bad: 'bg-bad-soft text-bad-text border-bad/25',
    warn: 'bg-warn-soft text-warn-text border-warn/25',
    info: 'bg-info-soft text-info-text border-info/25',
  }

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium ${tones[tone] || tones.neutral} ${className}`}
    >
      {children}
    </span>
  )
}
