import { Link } from 'react-router-dom'
import { formatNumber, formatPct } from '../../utils/format'
import { Badge } from '../common/Badge'
import { Card } from '../common/Card'

function StatCompare({ label, before, after, suffix = '' }) {
  const changed = before !== after
  return (
    <div className="rounded-lg border border-line bg-app p-3">
      <p className="text-[11px] font-medium text-muted">{label}</p>
      <div className="mt-1 flex items-baseline gap-2 text-sm tabular-nums">
        <span className="text-muted">{before}{suffix}</span>
        <span className="text-muted">→</span>
        <span className={`font-bold ${changed ? 'text-brand-text' : 'text-fg'}`}>
          {after}{suffix}
        </span>
      </div>
    </div>
  )
}

export function CleaningPreviewPanel({ result }) {
  if (!result) return null
  const { dry_run, report, before, after, sample, dataset } = result

  return (
    <div className="space-y-5">
      <Card
        title={dry_run ? 'Cleaning Preview (Dry Run)' : 'Cleaning Executed'}
        subtitle={
          dry_run
            ? 'No files were modified. Review the impact below before executing.'
            : 'Processed dataset saved to processed storage; original dataset remains untouched.'
        }
        actions={
          <Badge tone={dry_run ? 'warn' : 'ok'}>{dry_run ? 'Dry Run' : 'Saved'}</Badge>
        }
      >
        {dataset && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-ok/30 bg-ok-soft/50 px-4 py-3 text-sm">
            <div>
              <p className="font-semibold text-ok-text">New dataset created: {dataset.original_filename}</p>
              <p className="text-xs text-muted">
                {formatNumber(dataset.row_count)} rows · {dataset.column_count} columns
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Link
                to={`/datasets/${dataset.id}`}
                className="rounded-lg bg-brand px-3 py-1.5 text-xs font-medium text-white hover:opacity-90"
              >
                Open Dataset
              </Link>
              <Link
                to={`/profiling?dataset=${dataset.id}`}
                className="rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-medium text-fg hover:bg-surface-2"
              >
                Profile Result
              </Link>
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          <StatCompare label="Rows" before={formatNumber(before.rows)} after={formatNumber(after.rows)} />
          <StatCompare label="Columns" before={formatNumber(before.columns)} after={formatNumber(after.columns)} />
          <StatCompare
            label="Missing cells"
            before={formatNumber(before.missing_cells)}
            after={formatNumber(after.missing_cells)}
          />
          <StatCompare
            label="Duplicate rows"
            before={formatNumber(before.duplicate_rows)}
            after={formatNumber(after.duplicate_rows)}
          />
          <StatCompare
            label="Completeness"
            before={formatPct(before.completeness_pct)}
            after={formatPct(after.completeness_pct)}
          />
        </div>

        <div className="mt-5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted mb-2">
            Operation Breakdown ({formatNumber(report.values_changed)} cells modified, {formatNumber(report.rows_removed)} rows removed)
          </h3>
          <div className="overflow-x-auto rounded-lg border border-line">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="bg-surface-2">
                <tr className="border-b border-line text-muted">
                  <th className="py-2 px-3">Step</th>
                  <th className="py-2 px-3">Operation</th>
                  <th className="py-2 px-3 text-right">Rows</th>
                  <th className="py-2 px-3 text-right">Cols</th>
                  <th className="py-2 px-3 text-right">Values Changed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {report.operations.map((op, i) => (
                  <tr key={i}>
                    <td className="py-2 px-3 text-muted">{i + 1}</td>
                    <td className="py-2 px-3">
                      <span className="font-medium text-fg">{op.description}</span>
                      <span className="ml-2 font-mono text-[11px] text-muted">{op.type}</span>
                    </td>
                    <td className="py-2 px-3 text-right tabular-nums">
                      {op.rows_before} → {op.rows_after}
                    </td>
                    <td className="py-2 px-3 text-right tabular-nums">
                      {op.columns_before} → {op.columns_after}
                    </td>
                    <td className="py-2 px-3 text-right tabular-nums font-medium">{op.values_changed}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </Card>

      {sample?.rows?.length > 0 && (
        <Card title="Result Sample" subtitle={`First ${sample.rows.length} rows of cleaned output`}>
          <div className="overflow-x-auto rounded-lg border border-line">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="bg-surface-2">
                <tr className="border-b border-line">
                  {sample.columns.map((c) => (
                    <th key={c} className="py-2 px-3 font-semibold whitespace-nowrap">
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {sample.rows.map((row, idx) => (
                  <tr key={idx}>
                    {sample.columns.map((c) => {
                      const val = row[c]
                      return (
                        <td key={c} className="py-1.5 px-3 font-mono max-w-[200px] truncate">
                          {val === null || val === undefined ? (
                            <span className="rounded bg-bad-soft px-1 text-[10px] font-sans text-bad-text">null</span>
                          ) : (
                            val
                          )}
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  )
}
