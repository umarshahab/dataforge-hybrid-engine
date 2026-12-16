import { useRef, useState } from 'react'
import { useToast } from '../../context/ToastContext'
import { datasetsService } from '../../services'
import { formatBytes } from '../../utils/format'
import { Button } from '../common/Button'
import { Icon } from '../common/Icons'

const MAX_HINT_MB = 100

export function UploadDropzone({ onUploaded }) {
  const inputRef = useRef(null)
  const { notify } = useToast()
  const [dragging, setDragging] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [fileName, setFileName] = useState('')
  const [error, setError] = useState(null)

  const handleFile = async (file) => {
    if (!file) return
    setError(null)
    if (!file.name.toLowerCase().endsWith('.csv')) {
      setError('Only .csv files are currently supported.')
      return
    }
    if (file.size === 0) {
      setError('The selected file is empty.')
      return
    }

    setFileName(`${file.name} (${formatBytes(file.size)})`)
    setUploading(true)
    setProgress(0)

    try {
      const created = await datasetsService.upload(file, setProgress)
      notify({
        type: 'ok',
        title: 'Dataset uploaded',
        message: `${created.original_filename} (${created.row_count} rows, ${created.column_count} columns)`,
      })
      onUploaded?.(created)
    } catch (err) {
      setError(err.message || 'Upload failed.')
      notify({ type: 'bad', title: 'Upload failed', message: err.message })
    } finally {
      setUploading(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault()
        if (!uploading) setDragging(true)
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault()
        setDragging(false)
        if (!uploading) handleFile(e.dataTransfer.files?.[0])
      }}
      className={`rounded-xl border-2 border-dashed p-6 text-center transition-colors ${
        dragging ? 'border-brand bg-brand-soft/40' : 'border-line bg-surface'
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        accept=".csv,text/csv"
        aria-label="Upload CSV file"
        className="hidden"
        onChange={(e) => handleFile(e.target.files?.[0])}
      />
      <div className="mx-auto flex max-w-md flex-col items-center">
        <div className="mb-3 rounded-full bg-brand-soft p-3 text-brand-text">
          <Icon name="upload" className="w-5 h-5" />
        </div>
        <p className="text-sm font-semibold text-fg">Drop a CSV file here or choose from your computer</p>
        <p className="mt-1 text-xs text-muted">
          UTF-8 CSV with header row · Server limit default {MAX_HINT_MB} MB
        </p>

        <div className="mt-4">
          <Button
            onClick={() => inputRef.current?.click()}
            disabled={uploading}
            loading={uploading}
          >
            {uploading ? 'Uploading...' : 'Upload Dataset'}
          </Button>
        </div>

        {uploading && (
          <div className="mt-4 w-full">
            <div className="flex justify-between text-xs text-muted mb-1">
              <span className="truncate">{fileName}</span>
              <span className="tabular-nums">{progress}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-surface-2">
              <div
                className="h-full bg-brand transition-all duration-150"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}

        {error && (
          <div className="mt-4 w-full rounded-lg border border-bad/30 bg-bad-soft px-3 py-2 text-xs text-bad-text text-left">
            {error}
          </div>
        )}
      </div>
    </div>
  )
}
