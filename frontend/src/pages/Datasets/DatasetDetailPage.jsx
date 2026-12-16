import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Badge } from '../../components/common/Badge'
import { Button } from '../../components/common/Button'
import { Card } from '../../components/common/Card'
import { ConfirmDialog } from '../../components/common/ConfirmDialog'
import { ErrorState } from '../../components/common/ErrorState'
import { Icon } from '../../components/common/Icons'
import { Spinner } from '../../components/common/Spinner'
import { DatasetPreviewTable } from '../../components/dataset/DatasetPreviewTable'
import { useToast } from '../../context/ToastContext'
import { useAsync } from '../../hooks/useAsync'
import { datasetsService } from '../../services'
import { dtypeTone, formatBytes, formatDate, formatNumber, statusTone } from '../../utils/format'

export function DatasetDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { notify } = useToast()

  const { data: dataset, loading, error, reload } = useAsync(() => datasetsService.get(id), [id])
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const handleDelete = async () => {
    setDeleting(true)
    try {
      await datasetsService.remove(id)
      notify({ type: 'ok', title: 'Dataset deleted', message: dataset?.original_filename })
      navigate('/datasets')
    } catch (err) {
      notify({ type: 'bad', title: 'Delete failed', message: err.message })
    } finally {
      setDeleting(false)
    }
  }

  if (loading) return <Spinner label="Loading dataset details..." />
  if (error) return <ErrorState error={error} onRetry={reload} />
  if (!dataset) return null

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" onClick={() => navigate('/datasets')}>
            <Icon name="arrow-left" className="w-4 h-4" />
            Back
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold text-fg">{dataset.original_filename}</h2>
              <Badge tone={dataset.kind === 'processed' ? 'brand' : 'neutral'}>{dataset.kind}</Badge>
              <Badge tone={statusTone(dataset.status)}>{dataset.status}</Badge>
            </div>
            <p className="text-xs text-muted font-mono">ID: {dataset.id}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="primary" size="sm" onClick={() => navigate(`/profiling?dataset=${dataset.id}`)}>
            <Icon name="profiling" className="w-4 h-4" />
            Profile
          </Button>
          <Button variant="outline" size="sm" onClick={() => navigate(`/cleaning?dataset=${dataset.id}`)}>
            <Icon name="cleaning" className="w-4 h-4" />
            Clean
          </Button>
          <Button variant="outline" size="sm" onClick={() => navigate(`/analytics?dataset=${dataset.id}`)}>
            <Icon name="analytics" className="w-4 h-4" />
            Analytics
          </Button>
          <a
            href={datasetsService.downloadUrl(dataset.id)}
            download={dataset.original_filename}
            className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs font-medium text-fg hover:bg-surface-2"
          >
            <Icon name="download" className="w-4 h-4" />
            Download CSV
          </a>
          <Button variant="danger" size="sm" onClick={() => setConfirmOpen(true)}>
            <Icon name="trash" className="w-4 h-4" />
            Delete
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Card title="Metadata" className="lg:col-span-1">
          <dl className="space-y-2.5 text-xs">
            <div className="flex justify-between gap-2">
              <dt className="text-muted">Rows</dt>
              <dd className="font-semibold tabular-nums">{formatNumber(dataset.row_count)}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-muted">Columns</dt>
              <dd className="font-semibold tabular-nums">{dataset.column_count}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-muted">File Size</dt>
              <dd className="font-semibold tabular-nums">{formatBytes(dataset.file_size)}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-muted">Format</dt>
              <dd className="font-semibold uppercase">{dataset.file_format}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-muted">Created</dt>
              <dd className="text-right">{formatDate(dataset.created_at)}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-muted">Last Profiled</dt>
              <dd className="text-right">{dataset.profiled_at ? formatDate(dataset.profiled_at) : 'Not profiled'}</dd>
            </div>
            {dataset.parent_id && (
              <div className="flex justify-between gap-2">
                <dt className="text-muted">Source Dataset</dt>
                <dd>
                  <Link to={`/datasets/${dataset.parent_id}`} className="text-brand-text hover:underline font-mono">
                    {dataset.parent_id.slice(0, 8)}…
                  </Link>
                </dd>
              </div>
            )}
            <div className="pt-2 border-t border-line">
              <dt className="text-muted mb-1">SHA-256 Checksum</dt>
              <dd className="font-mono text-[11px] break-all text-muted">{dataset.checksum}</dd>
            </div>
          </dl>
        </Card>

        <Card title={`Schema (${dataset.columns.length} columns)`} className="lg:col-span-2">
          <div className="flex flex-wrap gap-2">
            {dataset.columns.map((col) => (
              <div
                key={col.name}
                className="flex items-center gap-2 rounded-lg border border-line bg-app px-2.5 py-1.5 text-xs"
              >
                <span className="text-[11px] text-muted tabular-nums">#{col.position + 1}</span>
                <span className="font-medium text-fg">{col.name}</span>
                <Badge tone={dtypeTone(col.dtype)}>{col.dtype}</Badge>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <DatasetPreviewTable dataset={dataset} />

      <ConfirmDialog
        open={confirmOpen}
        title="Delete dataset?"
        description={`Are you sure you want to permanently delete "${dataset.original_filename}"?`}
        confirmLabel="Delete Dataset"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  )
}
