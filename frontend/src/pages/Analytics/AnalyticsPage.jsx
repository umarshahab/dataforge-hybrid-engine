import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  DistributionView,
  EdaSummaryView,
  GroupByView,
  OutliersView,
  RelationshipView,
} from '../../components/analytics/AnalyticsViews'
import { CorrelationHeatmap } from '../../components/analytics/CorrelationHeatmap'
import { Button } from '../../components/common/Button'
import { Card } from '../../components/common/Card'
import { EmptyState } from '../../components/common/EmptyState'
import { ErrorState } from '../../components/common/ErrorState'
import { Icon } from '../../components/common/Icons'
import { Spinner } from '../../components/common/Spinner'
import { useToast } from '../../context/ToastContext'
import { useAsync } from '../../hooks/useAsync'
import { analyticsService, datasetsService } from '../../services'

const TABS = [
  { id: 'eda_summary', label: 'EDA Summary' },
  { id: 'correlation', label: 'Correlation' },
  { id: 'distribution', label: 'Distribution & Box Plot' },
  { id: 'outliers', label: 'Outlier Detection' },
  { id: 'groupby', label: 'Grouping & Aggregation' },
  { id: 'relationship', label: 'Cross-Column & Trend' },
]

export function AnalyticsPage() {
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

  const [detail, setDetail] = useState(null)
  const [tab, setTab] = useState('eda_summary')
  const [result, setResult] = useState(null)
  const [running, setRunning] = useState(false)
  const [error, setError] = useState(null)

  // Controls per analysis tab
  const [corrMethod, setCorrMethod] = useState('pearson')
  const [distCol, setDistCol] = useState('')
  const [distBins, setDistBins] = useState(10)
  const [outlierCol, setOutlierCol] = useState('')
  const [outlierMethod, setOutlierMethod] = useState('iqr')
  const [outlierThresh, setOutlierThresh] = useState('1.5')
  const [groupCol, setGroupCol] = useState('')
  const [groupAgg, setGroupAgg] = useState('count')
  const [groupTarget, setGroupTarget] = useState('')
  const [relX, setRelX] = useState('')
  const [relY, setRelY] = useState('')

  const allCols = useMemo(() => detail?.columns || [], [detail])
  const numericCols = useMemo(
    () => allCols.filter((c) => c.dtype === 'integer' || c.dtype === 'float'),
    [allCols],
  )

  const execute = useCallback(
    async (datasetId, payload) => {
      if (!datasetId) return
      setRunning(true)
      setError(null)
      try {
        const res = await analyticsService.run(datasetId, payload)
        setResult(res)
      } catch (err) {
        setError(err)
        notify({ type: 'bad', title: 'Analysis failed', message: err.message })
      } finally {
        setRunning(false)
      }
    },
    [notify],
  )

  useEffect(() => {
    if (!selectedId) {
      setDetail(null)
      setResult(null)
      return
    }
    let active = true
    setResult(null)
    setError(null)
    datasetsService
      .get(selectedId)
      .then((ds) => {
        if (!active) return
        setDetail(ds)
        const cols = ds.columns || []
        const num = cols.filter((c) => c.dtype === 'integer' || c.dtype === 'float')
        setDistCol(cols[0]?.name || '')
        setOutlierCol(num[0]?.name || cols[0]?.name || '')
        setGroupCol(cols[0]?.name || '')
        setGroupTarget(num[0]?.name || '')
        setRelX(cols[0]?.name || '')
        setRelY(cols[1]?.name || cols[0]?.name || '')
        if (tab === 'eda_summary') {
          execute(selectedId, { analysis_type: 'eda_summary' })
        }
      })
      .catch((err) => {
        if (active) setError(err)
      })
    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId])

  const handleTabChange = (nextTab) => {
    setTab(nextTab)
    setResult(null)
    setError(null)
    if (nextTab === 'eda_summary' && selectedId) {
      execute(selectedId, { analysis_type: 'eda_summary' })
    }
  }

  const handleRunCurrent = () => {
    if (!selectedId) return
    if (tab === 'eda_summary') {
      execute(selectedId, { analysis_type: 'eda_summary' })
    } else if (tab === 'correlation') {
      execute(selectedId, { analysis_type: 'correlation', method: corrMethod })
    } else if (tab === 'distribution') {
      execute(selectedId, { analysis_type: 'distribution', column: distCol, bins: Number(distBins) || 10 })
    } else if (tab === 'outliers') {
      const th = Number(outlierThresh)
      execute(selectedId, {
        analysis_type: 'outliers',
        column: outlierCol,
        method: outlierMethod,
        threshold: Number.isFinite(th) && th > 0 ? th : null,
      })
    } else if (tab === 'groupby') {
      execute(selectedId, {
        analysis_type: 'groupby',
        group_by: groupCol,
        agg: groupAgg,
        target: groupAgg === 'count' ? null : groupTarget || null,
      })
    } else if (tab === 'relationship') {
      execute(selectedId, { analysis_type: 'relationship', x_column: relX, y_column: relY })
    }
  }

  if (listLoading) return <Spinner label="Loading datasets..." />
  if (listError) return <ErrorState error={listError} onRetry={reloadList} />

  if (datasets.length === 0) {
    return (
      <EmptyState
        icon={<Icon name="analytics" className="w-6 h-6" />}
        title="No datasets available for analytics"
        description="Upload a CSV dataset first to explore distributions, correlations, outliers, and cross-column trends."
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
            <label htmlFor="analytics-dataset-select" className="block text-xs font-medium text-muted mb-1.5">
              Select Dataset
            </label>
            <select
              id="analytics-dataset-select"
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
          <div className="flex flex-wrap gap-1.5">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => handleTabChange(t.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  tab === t.id
                    ? 'bg-brand text-white'
                    : 'bg-surface-2 text-muted hover:text-fg'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 pt-4 border-t border-line flex flex-wrap items-end justify-between gap-3">
          {tab === 'eda_summary' && (
            <p className="text-xs text-muted">
              Computes extended descriptive statistics (quartiles, IQR, skewness, kurtosis) and categorical breakdowns.
            </p>
          )}

          {tab === 'correlation' && (
            <div className="flex flex-wrap items-center gap-3">
              <div>
                <label className="block text-[11px] text-muted mb-1">Method</label>
                <select
                  value={corrMethod}
                  onChange={(e) => setCorrMethod(e.target.value)}
                  className="rounded-lg border border-line bg-app px-2.5 py-1.5 text-xs text-fg"
                >
                  <option value="pearson">Pearson (linear)</option>
                  <option value="spearman">Spearman (rank)</option>
                </select>
              </div>
              <p className="text-xs text-muted">
                Requires at least 2 numeric columns ({numericCols.length} detected).
              </p>
            </div>
          )}

          {tab === 'distribution' && (
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label className="block text-[11px] text-muted mb-1">Column</label>
                <select
                  value={distCol}
                  onChange={(e) => setDistCol(e.target.value)}
                  className="rounded-lg border border-line bg-app px-2.5 py-1.5 text-xs text-fg"
                >
                  {allCols.map((c) => (
                    <option key={c.name} value={c.name}>
                      {c.name} ({c.dtype})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-muted mb-1">Histogram Bins</label>
                <input
                  type="number"
                  min={2}
                  max={50}
                  value={distBins}
                  onChange={(e) => setDistBins(e.target.value)}
                  className="w-24 rounded-lg border border-line bg-app px-2.5 py-1.5 text-xs text-fg"
                />
              </div>
            </div>
          )}

          {tab === 'outliers' && (
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label className="block text-[11px] text-muted mb-1">Numeric Column</label>
                <select
                  value={outlierCol}
                  onChange={(e) => setOutlierCol(e.target.value)}
                  className="rounded-lg border border-line bg-app px-2.5 py-1.5 text-xs text-fg"
                >
                  {allCols.map((c) => (
                    <option key={c.name} value={c.name}>
                      {c.name} ({c.dtype})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-muted mb-1">Method</label>
                <select
                  value={outlierMethod}
                  onChange={(e) => {
                    const m = e.target.value
                    setOutlierMethod(m)
                    setOutlierThresh(m === 'iqr' ? '1.5' : '3.0')
                  }}
                  className="rounded-lg border border-line bg-app px-2.5 py-1.5 text-xs text-fg"
                >
                  <option value="iqr">IQR Fence</option>
                  <option value="zscore">Z-Score</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-muted mb-1">Threshold</label>
                <input
                  type="number"
                  step="0.1"
                  min="0.1"
                  value={outlierThresh}
                  onChange={(e) => setOutlierThresh(e.target.value)}
                  className="w-24 rounded-lg border border-line bg-app px-2.5 py-1.5 text-xs text-fg"
                />
              </div>
            </div>
          )}

          {tab === 'groupby' && (
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label className="block text-[11px] text-muted mb-1">Group By</label>
                <select
                  value={groupCol}
                  onChange={(e) => setGroupCol(e.target.value)}
                  className="rounded-lg border border-line bg-app px-2.5 py-1.5 text-xs text-fg"
                >
                  {allCols.map((c) => (
                    <option key={c.name} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-muted mb-1">Aggregation</label>
                <select
                  value={groupAgg}
                  onChange={(e) => setGroupAgg(e.target.value)}
                  className="rounded-lg border border-line bg-app px-2.5 py-1.5 text-xs text-fg"
                >
                  <option value="count">Row Count</option>
                  <option value="mean">Mean</option>
                  <option value="median">Median</option>
                  <option value="sum">Sum</option>
                  <option value="min">Min</option>
                  <option value="max">Max</option>
                </select>
              </div>
              {groupAgg !== 'count' && (
                <div>
                  <label className="block text-[11px] text-muted mb-1">Target Numeric Column</label>
                  <select
                    value={groupTarget}
                    onChange={(e) => setGroupTarget(e.target.value)}
                    className="rounded-lg border border-line bg-app px-2.5 py-1.5 text-xs text-fg"
                  >
                    {allCols.map((c) => (
                      <option key={c.name} value={c.name}>
                        {c.name} ({c.dtype})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}

          {tab === 'relationship' && (
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label className="block text-[11px] text-muted mb-1">X Column</label>
                <select
                  value={relX}
                  onChange={(e) => setRelX(e.target.value)}
                  className="rounded-lg border border-line bg-app px-2.5 py-1.5 text-xs text-fg"
                >
                  {allCols.map((c) => (
                    <option key={c.name} value={c.name}>
                      {c.name} ({c.dtype})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-muted mb-1">Y Column</label>
                <select
                  value={relY}
                  onChange={(e) => setRelY(e.target.value)}
                  className="rounded-lg border border-line bg-app px-2.5 py-1.5 text-xs text-fg"
                >
                  {allCols.map((c) => (
                    <option key={c.name} value={c.name}>
                      {c.name} ({c.dtype})
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          <Button onClick={handleRunCurrent} loading={running} disabled={!detail}>
            Run Analysis
          </Button>
        </div>
      </Card>

      {error && <ErrorState error={error} />}

      {running ? (
        <Spinner label="Computing analytics..." />
      ) : (
        result && (
          <>
            {result.analysis_type === 'eda_summary' && <EdaSummaryView data={result} />}
            {result.analysis_type === 'correlation' && <CorrelationHeatmap data={result} />}
            {result.analysis_type === 'distribution' && <DistributionView data={result} />}
            {result.analysis_type === 'outliers' && <OutliersView data={result} />}
            {result.analysis_type === 'groupby' && <GroupByView data={result} />}
            {result.analysis_type === 'relationship' && <RelationshipView data={result} />}
          </>
        )
      )}
    </div>
  )
}
