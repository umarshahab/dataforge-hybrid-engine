import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Badge } from '../../components/common/Badge'
import { Button } from '../../components/common/Button'
import { Card, MetricCard } from '../../components/common/Card'
import { EmptyState } from '../../components/common/EmptyState'
import { ErrorState } from '../../components/common/ErrorState'
import { Icon } from '../../components/common/Icons'
import { Spinner } from '../../components/common/Spinner'
import { ColumnProfileTable } from '../../components/profiling/ColumnProfileTable'
import { ProfilingCharts } from '../../components/profiling/ProfilingCharts'
import { useToast } from '../../context/ToastContext'
import { useAsync } from '../../hooks/useAsync'
import { datasetsService } from '../../services'
import { formatBytes, formatDate, formatNumber, formatPct } from '../../utils/format'

export function DataProfilingPage() {
  const navigate = useNavigate()
  const { notify } = useToast()
  const [searchParams, setSearchParams] = useSearchParams()
  const selectedId = searchParams.get('dataset') || ''

  const {
    data: listData,
    loading: listLoading,
    error: listError,
    reload: reloadList,
  } = useAsync(() => datasetsService.list({ page: 1, page_size: 100 }), [])

  const datasets = listData?.items || []

  useEffect(() => {
    if (!selectedId && datasets.length > 0) {
      setSearchParams({ dataset: datasets[0].id }, { replace: true })
    }
  }, [selectedId, datasets, setSearchParams])

  const [profile, setProfile] = useState(null)
  const [loadingProfile, setLoadingProfile] = useState(false)
  const [running, setRunning] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (!selectedId) {
      setProfile(null)
      return
    }
    let active = true
    setLoadingProfile(true)
    setError(null)
    datasetsService
      .getProfile(selectedId)
      .then((res) => {
        if (active) setProfile(res)
      })
      .catch((err) => {
        if (active) setError(err)
      })
      .finally(() => {
        if (active) setLoadingProfile(false)
      })
    return () => {
      active = false
    }
  }, [selectedId])

  const handleRunProfiling = async () => {
    if (!selectedId) return
    setRunning(true)
    setError(null)
    try {
      const res = await datasetsService.runProfile(selectedId)
      setProfile(res)
      notify({ type: 'ok', title: 'Profiling complete', message: `Analyzed ${res.overview.rows} rows.` })
    } catch (err) {
      setError(err)
      notify({ type: 'bad', title: 'Profiling failed', message: err.message })
    } finally {
      setRunning(false)
    }
  }

  if (listLoading) return <Spinner label="Loading datasets..." />
  if (listError) return <ErrorState error={listError} onRetry={reloadList} />

  if (datasets.length === 0) {
    return (
      <EmptyState
        icon={<Icon name="profiling" className="w-6 h-6" />}
        title="No datasets available to profile"
        description="Upload a CSV dataset first to inspect column distributions, missing values, and statistics."
        action={
          <Button onClick={() => navigate('/datasets')}>
            <Icon name="upload" className="w-4 h-4" />
            Go to Datasets
          </Button>
        }
      />
    )
  }

  return (
    <div className="space-y-6">
      <Card>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex-1 min-w-[240px]">
            <label htmlFor="profile-dataset-select" className="block text-xs font-medium text-muted mb-1.5">
              Select Dataset
            </label>
            <select
              id="profile-dataset-select"
              value={selectedId}
              onChange={(e) => setSearchParams({ dataset: e.target.value })}
              className="w-full max-w-md rounded-lg border border-line bg-app px-3 py-2 text-sm text-fg"
            >
              {datasets.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.original_filename} ({d.row_count} rows · {d.kind})
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-2">
            {profile && (
              <div className="text-right text-xs text-muted mr-2">
                <div>
                  Engine: <Badge tone="brand">{profile.engine}</Badge>
                </div>
                <div className="mt-1">Profiled {formatDate(profile.profiled_at)}</div>
              </div>
            )}
            <Button onClick={handleRunProfiling} loading={running} disabled={!selectedId}>
              <Icon name="profiling" className="w-4 h-4" />
              {profile ? 'Re-run Profiling' : 'Run Profiling'}
            </Button>
          </div>
        </div>
      </Card>

      {error && <ErrorState error={error} />}

      {loadingProfile ? (
        <Spinner label="Checking stored profile..." />
      ) : !profile ? (
        <EmptyState
          icon={<Icon name="profiling" className="w-6 h-6" />}
          title="Dataset has not been profiled yet"
          description="Click Run Profiling to compute missing values, duplicates, data types, distributions, and numeric statistics."
          action={
            <Button onClick={handleRunProfiling} loading={running}>
              Run Profiling Now
            </Button>
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            <MetricCard label="Rows" value={formatNumber(profile.overview.rows)} tone="brand" />
            <MetricCard label="Columns" value={formatNumber(profile.overview.columns)} tone="info" />
            <MetricCard label="Missing Cells" value={formatNumber(profile.overview.missing_cells)} tone="bad" />
            <MetricCard
              label="Duplicate Rows"
              value={formatNumber(profile.overview.duplicate_rows)}
              hint={profile.overview.duplicate_pct !== null ? `${profile.overview.duplicate_pct}%` : undefined}
              tone="warn"
            />
            <MetricCard label="Completeness" value={formatPct(profile.overview.completeness_pct)} tone="ok" />
            <MetricCard label="Memory Est." value={formatBytes(profile.overview.memory_estimate_bytes)} tone="brand" />
          </div>

          <ProfilingCharts profile={profile} />
          <ColumnProfileTable columns={profile.columns} />
        </>
      )}
    </div>
  )
}
