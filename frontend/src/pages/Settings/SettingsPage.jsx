import { Badge } from '../../components/common/Badge'
import { Button } from '../../components/common/Button'
import { Card } from '../../components/common/Card'
import { ErrorState } from '../../components/common/ErrorState'
import { Icon } from '../../components/common/Icons'
import { Spinner } from '../../components/common/Spinner'
import { useAsync } from '../../hooks/useAsync'
import { settingsService } from '../../services'
import { formatBytes, formatDate, formatNumber } from '../../utils/format'

function StatusRow({ label, status }) {
  return (
    <div className="flex items-start justify-between gap-4 rounded-lg border border-line bg-app p-3.5">
      <div>
        <p className="text-sm font-medium text-fg">{label}</p>
        <p className="mt-0.5 text-xs text-muted">{status.detail}</p>
      </div>
      <Badge tone={status.ok ? 'ok' : 'bad'}>{status.ok ? 'Healthy' : 'Unavailable'}</Badge>
    </div>
  )
}

export function SettingsPage() {
  const { data, loading, error, reload } = useAsync(() => settingsService.get(), [])

  if (loading) return <Spinner label="Loading environment status..." />
  if (error) return <ErrorState error={error} onRetry={reload} />

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <Button variant="outline" size="sm" onClick={reload}>
          <Icon name="refresh" className="w-4 h-4" />
          Refresh Status
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card title="System Health" subtitle="Live status of API, Database, and Rust Native Engine">
          <div className="space-y-3">
            <StatusRow label="FastAPI Backend" status={data.api} />
            <StatusRow label={`Database (${data.database_dialect})`} status={data.database} />
            <StatusRow
              label={`Rust Native Engine ${data.rust_engine_version ? `v${data.rust_engine_version}` : ''}`}
              status={data.rust_engine}
            />
          </div>
        </Card>

        <Card title="Application & Runtime" subtitle="Configuration metadata (secrets are never exposed)">
          <dl className="space-y-2.5 text-xs">
            <div className="flex justify-between gap-3">
              <dt className="text-muted">Application</dt>
              <dd className="font-semibold">
                {data.app_name} v{data.app_version}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted">Environment</dt>
              <dd>
                <Badge tone={data.environment === 'production' ? 'ok' : 'info'}>{data.environment}</Badge>
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted">Debug Mode</dt>
              <dd className="font-mono">{String(data.debug)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted">Active Data Engine</dt>
              <dd>
                <Badge tone="brand">{data.engine_in_use}</Badge>
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted">Python Version</dt>
              <dd className="font-mono">{data.python_version}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted">Platform</dt>
              <dd className="font-mono text-right">{data.platform}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted">Max Upload Limit</dt>
              <dd className="font-semibold">{data.max_upload_mb} MB</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted">Server Time</dt>
              <dd>{formatDate(data.server_time)}</dd>
            </div>
          </dl>
        </Card>
      </div>

      <Card title="Storage Summary" subtitle="Managed dataset files on local storage">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-lg border border-line bg-app p-4">
            <p className="text-xs text-muted">Original Uploads</p>
            <p className="mt-1 text-xl font-bold text-fg tabular-nums">
              {formatNumber(data.storage_original_files)} file(s)
            </p>
            <p className="mt-0.5 text-xs text-muted">{formatBytes(data.storage_original_bytes)}</p>
          </div>
          <div className="rounded-lg border border-line bg-app p-4">
            <p className="text-xs text-muted">Processed Outputs</p>
            <p className="mt-1 text-xl font-bold text-fg tabular-nums">
              {formatNumber(data.storage_processed_files)} file(s)
            </p>
            <p className="mt-0.5 text-xs text-muted">{formatBytes(data.storage_processed_bytes)}</p>
          </div>
        </div>
      </Card>
    </div>
  )
}
