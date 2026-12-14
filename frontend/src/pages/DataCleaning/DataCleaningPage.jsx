import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  OPERATION_META,
  OperationCard,
  defaultOperation,
  serializeOperation,
} from '../../components/cleaning/OperationBuilder'
import { CleaningHistoryList } from '../../components/cleaning/CleaningHistoryList'
import { CleaningPreviewPanel } from '../../components/cleaning/CleaningPreviewPanel'
import { Button } from '../../components/common/Button'
import { Card } from '../../components/common/Card'
import { ConfirmDialog } from '../../components/common/ConfirmDialog'
import { EmptyState } from '../../components/common/EmptyState'
import { ErrorState } from '../../components/common/ErrorState'
import { Icon } from '../../components/common/Icons'
import { Spinner } from '../../components/common/Spinner'
import { useToast } from '../../context/ToastContext'
import { useAsync } from '../../hooks/useAsync'
import { datasetsService } from '../../services'

export function DataCleaningPage() {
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
  const [history, setHistory] = useState([])
  const [loadingDetail, setLoadingDetail] = useState(false)

  const [operations, setOperations] = useState([])
  const [newOpType, setNewOpType] = useState(OPERATION_META[0].type)
  const [outputName, setOutputName] = useState('')

  const [running, setRunning] = useState(false)
  const [confirmExecute, setConfirmExecute] = useState(false)
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)

  const loadDatasetContext = useCallback(async (id) => {
    if (!id) return
    setLoadingDetail(true)
    setError(null)
    try {
      const [ds, hist] = await Promise.all([datasetsService.get(id), datasetsService.cleaningHistory(id)])
      setDetail(ds)
      setHistory(hist)
    } catch (err) {
      setError(err)
    } finally {
      setLoadingDetail(false)
    }
  }, [])

  useEffect(() => {
    setOperations([])
    setResult(null)
    setOutputName('')
    if (selectedId) loadDatasetContext(selectedId)
  }, [selectedId, loadDatasetContext])

  const addOperation = () => {
    setOperations((prev) => [...prev, defaultOperation(newOpType, detail?.columns || [])])
  }

  const updateOperation = (idx, updated) => {
    setOperations((prev) => prev.map((o, i) => (i === idx ? updated : o)))
  }

  const moveOperation = (idx, dir) => {
    setOperations((prev) => {
      const next = [...prev]
      const target = idx + dir
      if (target < 0 || target >= next.length) return prev
      ;[next[idx], next[target]] = [next[target], next[idx]]
      return next
    })
  }

  const removeOperation = (idx) => {
    setOperations((prev) => prev.filter((_, i) => i !== idx))
  }

  const runClean = async (dryRun) => {
    if (!selectedId || operations.length === 0) return
    setRunning(true)
    setError(null)
    try {
      const payload = {
        dry_run: dryRun,
        output_name: dryRun ? null : outputName.trim() || null,
        operations: operations.map(serializeOperation),
      }
      const res = await datasetsService.clean(selectedId, payload)
      setResult(res)
      if (dryRun) {
        notify({ type: 'info', title: 'Preview ready', message: 'Review the changes below before saving.' })
      } else {
        notify({
          type: 'ok',
          title: 'Cleaning executed',
          message: `Saved ${res.dataset?.original_filename}`,
        })
        reloadList()
        loadDatasetContext(selectedId)
      }
    } catch (err) {
      setError(err)
      notify({ type: 'bad', title: dryRun ? 'Preview failed' : 'Cleaning failed', message: err.message })
    } finally {
      setRunning(false)
      setConfirmExecute(false)
    }
  }

  if (listLoading) return <Spinner label="Loading datasets..." />
  if (listError) return <ErrorState error={listError} onRetry={reloadList} />

  if (datasets.length === 0) {
    return (
      <EmptyState
        icon={<Icon name="cleaning" className="w-6 h-6" />}
        title="No datasets available to clean"
        description="Upload a CSV dataset first to build and run a cleaning pipeline."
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
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label htmlFor="clean-dataset-select" className="block text-xs font-medium text-muted mb-1.5">
              Source Dataset (never modified)
            </label>
            <select
              id="clean-dataset-select"
              value={selectedId}
              onChange={(e) => setSearchParams({ dataset: e.target.value })}
              className="w-full rounded-lg border border-line bg-app px-3 py-2 text-sm text-fg"
            >
              {datasets.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.original_filename} ({d.row_count} rows · {d.kind})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="clean-output-name" className="block text-xs font-medium text-muted mb-1.5">
              Output Filename (optional)
            </label>
            <input
              id="clean-output-name"
              type="text"
              value={outputName}
              onChange={(e) => setOutputName(e.target.value)}
              placeholder="Defaults to <dataset>_cleaned.csv"
              className="w-full rounded-lg border border-line bg-app px-3 py-2 text-sm text-fg placeholder:text-muted"
            />
          </div>
        </div>
      </Card>

      {loadingDetail ? (
        <Spinner label="Loading dataset schema..." />
      ) : (
        <Card
          title="Cleaning Pipeline Builder"
          subtitle="Add operations in order, preview changes safely, then execute to create a new processed dataset"
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={newOpType}
                onChange={(e) => setNewOpType(e.target.value)}
                aria-label="Choose cleaning operation"
                className="rounded-lg border border-line bg-app px-2.5 py-1.5 text-xs text-fg"
              >
                {OPERATION_META.map((m) => (
                  <option key={m.type} value={m.type}>
                    {m.label}
                  </option>
                ))}
              </select>
              <Button variant="secondary" size="sm" onClick={addOperation} disabled={!detail}>
                <Icon name="plus" className="w-3.5 h-3.5" />
                Add Step
              </Button>
            </div>
          }
        >
          {operations.length === 0 ? (
            <p className="py-6 text-center text-xs text-muted">
              No steps added yet. Choose an operation above and click <strong>Add Step</strong>.
            </p>
          ) : (
            <div className="space-y-3">
              {operations.map((op, idx) => (
                <OperationCard
                  key={idx}
                  op={op}
                  index={idx}
                  total={operations.length}
                  columns={detail?.columns || []}
                  onChange={updateOperation}
                  onMove={moveOperation}
                  onRemove={removeOperation}
                />
              ))}
              <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-line">
                <Button variant="outline" onClick={() => runClean(true)} loading={running}>
                  Preview Changes (Dry Run)
                </Button>
                <Button variant="primary" onClick={() => setConfirmExecute(true)} disabled={running}>
                  Execute &amp; Save Processed Dataset
                </Button>
              </div>
            </div>
          )}
        </Card>
      )}

      {error && <ErrorState error={error} />}

      {result && <CleaningPreviewPanel result={result} />}

      <CleaningHistoryList items={history} currentDatasetId={selectedId} />

      <ConfirmDialog
        open={confirmExecute}
        title="Execute cleaning pipeline?"
        description={`This will run ${operations.length} cleaning step(s) on "${detail?.original_filename}" and save a new processed CSV file. Your original dataset will remain untouched.`}
        confirmLabel="Execute & Save"
        variant="primary"
        loading={running}
        onConfirm={() => runClean(false)}
        onCancel={() => setConfirmExecute(false)}
      />
    </div>
  )
}
