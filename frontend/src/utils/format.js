export function formatBytes(bytes) {
  if (bytes === null || bytes === undefined || Number.isNaN(bytes)) return '—'
  if (bytes === 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1)
  const val = bytes / 1024 ** idx
  return `${val >= 100 || idx === 0 ? val.toFixed(0) : val.toFixed(1)} ${units[idx]}`
}

export function formatNumber(n) {
  if (n === null || n === undefined || Number.isNaN(n)) return '—'
  return new Intl.NumberFormat('en-US').format(n)
}

export function formatStat(n) {
  if (n === null || n === undefined) return '—'
  if (typeof n === 'string') return n
  if (Number.isNaN(n)) return '—'
  return Number.isInteger(n) ? formatNumber(n) : Number(n).toFixed(3).replace(/\.?0+$/, '')
}

export function formatDuration(ms) {
  if (ms === null || ms === undefined) return '—'
  if (ms < 1000) return `${Math.round(ms)} ms`
  return `${(ms / 1000).toFixed(2)} s`
}

export function formatDate(iso) {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function formatPct(val) {
  if (val === null || val === undefined || Number.isNaN(val)) return '—'
  return `${Number(val).toFixed(1)}%`
}

export function dtypeTone(dtype) {
  switch (dtype) {
    case 'integer':
    case 'float':
      return 'brand'
    case 'boolean':
      return 'info'
    case 'datetime':
      return 'warn'
    case 'empty':
      return 'bad'
    default:
      return 'neutral'
  }
}

export function statusTone(status) {
  switch (status) {
    case 'completed':
    case 'profiled':
    case 'ok':
      return 'ok'
    case 'failed':
    case 'error':
      return 'bad'
    case 'running':
    case 'ready':
      return 'info'
    case 'pending':
    case 'cancelled':
      return 'warn'
    default:
      return 'neutral'
  }
}
