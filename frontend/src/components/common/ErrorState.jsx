import { Button } from './Button'

export function ErrorState({ title = 'Something went wrong', error, onRetry }) {
  const message = typeof error === 'string' ? error : error?.message || 'Unexpected error occurred.'

  return (
    <div className="rounded-xl border border-bad/30 bg-bad-soft/50 p-5 text-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-semibold text-bad-text">{title}</p>
          <p className="mt-1 text-xs text-fg/85">{message}</p>
        </div>
        {onRetry && (
          <Button variant="outline" size="sm" onClick={onRetry}>
            Retry
          </Button>
        )}
      </div>
    </div>
  )
}
