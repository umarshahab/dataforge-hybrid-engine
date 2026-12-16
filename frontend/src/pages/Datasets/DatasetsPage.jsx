import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Badge } from '../../components/common/Badge'
import { Button } from '../../components/common/Button'
import { Card } from '../../components/common/Card'
import { ConfirmDialog } from '../../components/common/ConfirmDialog'
import { DataTable } from '../../components/common/DataTable'
import { EmptyState } from '../../components/common/EmptyState'
import { ErrorState } from '../../components/common/ErrorState'
import { Icon } from '../../components/common/Icons'
import { Pagination } from '../../components/common/Pagination'
import { Spinner } from '../../components/common/Spinner'
import { UploadDropzone } from '../../components/dataset/UploadDropzone'
import { useToast } from '../../context/ToastContext'
import { useDebounce } from '../../hooks/useDebounce'
import { datasetsService } from '../../services'
import { formatBytes, formatDate, formatNumber, statusTone } from '../../utils/format'

export function DatasetsPage() {
  const navigate = useNavigate()
  const { notify } = useToast()

  const [search, setSearch] = useState('')
  const debouncedSearch = useDebounce(search, 300)
  const [kind, setKind] = useState('')
  const [status, setStatus] = useState('')
  const [sortBy, setSortBy] = useState('created_at')
  const [sortDir, setSortDir] = useState('desc')
  const [page, setPage] = useState(1)
  const pageSize = 15

  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await datasetsService.list({
        search: debouncedSearch || undefined,
        kind: kind || undefined,
        status: status || undefined,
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
  }, [debouncedSearch, kind, status, sortBy, sortDir, page])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    setPage(1)
  }, [debouncedSearch, kind, status, sortBy, sortDir])

  const handleSort = (key) => {
    if (sortBy === key) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    else {
      setSortBy(key)
      setSortDir('asc')
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await datasetsService.remove(deleteTarget.id)
      notify({
        type: 'ok',
        title: 'Dataset deleted',
        message: `${deleteTarget.original_filename} has been removed.`,
      })
      setDeleteTarget(null)
      load()
    } catch (err) {
      notify({ type: 'bad', title: 'Delete failed', message: err.message })
    } finally {
      setDeleting(false)
    }
  }

  const columns = [
    {
      key: 'original_filename',
      label: 'Dataset',
      sortable: true,
      render: (row) => (
        <div className="min-w-[180px]">
          <Link to={`/datasets/${row.id}`} className="font-medium text-fg hover:text-brand-text">
            {row.original_filename}
          </Link>
          <p className="text-[11px] text-muted font-mono">{row.id.slice(0, 8)}…</p>
        </div>
      ),
    },
    {
      key: 'kind',
      label: 'Kind',
      render: (row) => <Badge tone={row.kind === 'processed' ? 'brand' : 'neutral'}>{row.kind}</Badge>,
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => <Badge tone={statusTone(row.status)}>{row.status}</Badge>,
    },
    {
      key: 'row_count',
      label: 'Rows',
      sortable: true,
      align: 'right',
      render: (row) => <span className="tabular-nums">{formatNumber(row.row_count)}</span>,
    },
    {
      key: 'column_count',
      label: 'Cols',
      sortable: true,
      align: 'right',
      render: (row) => <span className="tabular-nums">{row.column_count}</span>,
    },
    {
      key: 'file_size',
      label: 'Size',
      sortable: true,
      align: 'right',
      render: (row) => <span className="tabular-nums">{formatBytes(row.file_size)}</span>,
    },
    {
      key: 'created_at',
      label: 'Uploaded',
      sortable: true,
      render: (row) => <span className="text-xs text-muted whitespace-nowrap">{formatDate(row.created_at)}</span>,
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (row) => (
        <div className="inline-flex items-center justify-end gap-1">
          <Button variant="ghost" size="sm" onClick={() => navigate(`/datasets/${row.id}`)} title="Explore">
            <Icon name="eye" className="w-4 h-4" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate(`/profiling?dataset=${row.id}`)}
            title="Profile"
          >
            <Icon name="profiling" className="w-4 h-4" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate(`/cleaning?dataset=${row.id}`)}
            title="Clean"
          >
            <Icon name="cleaning" className="w-4 h-4" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate(`/analytics?dataset=${row.id}`)}
            title="Analytics"
          >
            <Icon name="analytics" className="w-4 h-4" />
          </Button>
          <a
            href={datasetsService.downloadUrl(row.id)}
            download={row.original_filename}
            className="inline-flex items-center justify-center rounded-lg p-1.5 text-muted hover:bg-surface-2 hover:text-fg"
            title="Download CSV"
          >
            <Icon name="download" className="w-4 h-4" />
          </a>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setDeleteTarget(row)}
            className="text-bad-text"
            title="Delete"
          >
            <Icon name="trash" className="w-4 h-4" />
          </Button>
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <UploadDropzone onUploaded={() => load()} />

      <Card
        title="Registered Datasets"
        subtitle={data ? `${formatNumber(data.total)} dataset(s) total` : undefined}
        actions={
          <Button variant="ghost" size="sm" onClick={load}>
            <Icon name="refresh" className="w-4 h-4" />
            Refresh
          </Button>
        }
      >
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Icon name="search" className="w-4 h-4 text-muted absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search dataset filename..."
              className="w-full rounded-lg border border-line bg-app pl-9 pr-3 py-1.5 text-sm text-fg placeholder:text-muted focus:border-brand focus:outline-none"
            />
          </div>
          <select
            value={kind}
            onChange={(e) => setKind(e.target.value)}
            aria-label="Filter by kind"
            className="rounded-lg border border-line bg-app px-2.5 py-1.5 text-sm text-fg"
          >
            <option value="">All kinds</option>
            <option value="original">Original</option>
            <option value="processed">Processed</option>
          </select>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            aria-label="Filter by status"
            className="rounded-lg border border-line bg-app px-2.5 py-1.5 text-sm text-fg"
          >
            <option value="">All statuses</option>
            <option value="ready">Ready</option>
            <option value="profiled">Profiled</option>
          </select>
        </div>

        {error ? (
          <ErrorState error={error} onRetry={load} />
        ) : loading ? (
          <Spinner label="Loading datasets..." />
        ) : data && data.items.length === 0 ? (
          <EmptyState
            title="No datasets found"
            description={
              debouncedSearch || kind || status
                ? 'Try clearing your search or filters.'
                : 'Upload a CSV file above to get started.'
            }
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
              <Pagination
                page={page}
                pageSize={pageSize}
                total={data.total}
                onPageChange={setPage}
              />
            )}
          </>
        )}
      </Card>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete dataset?"
        description={
          deleteTarget
            ? `This will permanently delete "${deleteTarget.original_filename}" and its profiling records. Any derived processed datasets will remain intact.`
            : ''
        }
        confirmLabel="Delete Dataset"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  )
}
