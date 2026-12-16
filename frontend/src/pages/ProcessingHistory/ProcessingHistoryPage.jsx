import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Badge } from '../../components/common/Badge'
import { Button } from '../../components/common/Button'
import { Card } from '../../components/common/Card'
import { DataTable } from '../../components/common/DataTable'
import { EmptyState } from '../../components/common/EmptyState'
import { ErrorState } from '../../components/common/ErrorState'
import { Icon } from '../../components/common/Icons'
import { Pagination } from '../../components/common/Pagination'
import { Spinner } from '../../components/common/Spinner'
import { jobsService } from '../../services'
import { formatDate, formatDuration, formatNumber, statusTone } from '../../utils/format'

export function ProcessingHistoryPage() {
  const [status, setStatus] = useState('')
  const [operation, setOperation] = useState('')
  const [sortBy, setSortBy] = useState('created_at')
  const [sortDir, setSortDir] = useState('desc')
  const [page, setPage] = useState(1)
  const pageSize = 20

  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await jobsService.list({
        status: status || undefined,
        operation: operation || undefined,
        sort_by: sortBy,
        sort_dir: sortDir,
        page,
        page_size: pageSize,
      })
      setData(res)
    } catch (err) {
      setError(err)
    } finally {
      setLoading(false)
    }
  }, [status, operation, sortBy, sortDir, page])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    setPage(1)
  }, [status, operation, sortBy, sortDir])

  const handleSort = (key) => {
    if (sortBy === key) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    else {
      setSortBy(key)
      setSortDir('asc')
    }
  }

  const columns = [
    {
      key: 'operation',
      label: 'Operation',
      sortable: true,
      render: (row) => (
        <div>
          <span className="font-medium capitalize text-fg">{row.operation}</span>
          <p className="text-[11px] text-muted font-mono">{row.id.slice(0, 8)}…</p>
        </div>
      ),
    },
    {
      key: 'dataset',
      label: 'Dataset',
      render: (row) =>
        row.dataset_id ? (
          <Link to={`/datasets/${row.dataset_id}`} className="font-medium text-brand-text hover:underline">
            {row.dataset_label || row.dataset_id.slice(0, 8)}
          </Link>
        ) : (
          <span className="text-muted">
            {row.dataset_label || '—'} {row.dataset_label && <span className="text-[11px]">(deleted)</span>}
          </span>
        ),
    },
    {
      key: 'status',
      label: 'Status',
      sortable: true,
      render: (row) => <Badge tone={statusTone(row.status)}>{row.status}</Badge>,
    },
    {
      key: 'rows',
      label: 'Rows (In → Out)',
      align: 'right',
      render: (row) => (
        <span className="tabular-nums text-xs">
          {formatNumber(row.input_rows)} → {formatNumber(row.output_rows)}
        </span>
      ),
    },
    {
      key: 'duration_ms',
      label: 'Duration',
      sortable: true,
      align: 'right',
      render: (row) => <span className="tabular-nums text-xs">{formatDuration(row.duration_ms)}</span>,
    },
    {
      key: 'created_at',
      label: 'Created',
      sortable: true,
      render: (row) => <span className="text-xs text-muted whitespace-nowrap">{formatDate(row.created_at)}</span>,
    },
    {
      key: 'error_message',
      label: 'Details',
      render: (row) =>
        row.error_message ? (
          <span className="text-xs text-bad-text max-w-xs block truncate" title={row.error_message}>
            {row.error_message}
          </span>
        ) : (
          <span className="text-xs text-muted">—</span>
        ),
    },
  ]

  return (
    <Card
      title="Processing Jobs"
      subtitle={data ? `${formatNumber(data.total)} job(s) recorded` : undefined}
      actions={
        <Button variant="ghost" size="sm" onClick={load}>
          <Icon name="refresh" className="w-4 h-4" />
          Refresh
        </Button>
      }
    >
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <select
          value={operation}
          onChange={(e) => setOperation(e.target.value)}
          aria-label="Filter by operation"
          className="rounded-lg border border-line bg-app px-2.5 py-1.5 text-sm text-fg"
        >
          <option value="">All operations</option>
          <option value="upload">Upload</option>
          <option value="profile">Profile</option>
          <option value="clean">Clean</option>
          <option value="analytics">Analytics</option>
        </select>

        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          aria-label="Filter by status"
          className="rounded-lg border border-line bg-app px-2.5 py-1.5 text-sm text-fg"
        >
          <option value="">All statuses</option>
          <option value="completed">Completed</option>
          <option value="failed">Failed</option>
          <option value="running">Running</option>
          <option value="pending">Pending</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      {error ? (
        <ErrorState error={error} onRetry={load} />
      ) : loading ? (
        <Spinner label="Loading processing history..." />
      ) : data && data.items.length === 0 ? (
        <EmptyState
          icon={<Icon name="history" className="w-6 h-6" />}
          title="No processing jobs recorded"
          description="Jobs appear automatically when datasets are uploaded, profiled, or cleaned."
        />
      ) : (
        <>
          <DataTable
            columns={columns}
            rows={data?.items || []}
            sortBy={sortBy}
            sortDir={sortDir}
            onSort={handleSort}
          />
          {data && (
            <Pagination page={page} pageSize={pageSize} total={data.total} onPageChange={setPage} />
          )}
        </>
      )}
    </Card>
  )
}
