import { dtypeTone, formatNumber, formatPct, formatStat } from '../../utils/format'
import { Badge } from '../common/Badge'
import { Card } from '../common/Card'

export function ColumnProfileTable({ columns }) {
  return (
    <Card
      title="Column Profiles"
      subtitle="Numeric summary stats are computed only on integer and float columns"
    >
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-line text-[11px] uppercase tracking-wider text-muted">
              <th className="py-2.5 px-3">Column</th>
              <th className="py-2.5 px-3">Type</th>
              <th className="py-2.5 px-3 text-right">Non-Null</th>
              <th className="py-2.5 px-3 text-right">Null</th>
              <th className="py-2.5 px-3 text-right">Unique</th>
              <th className="py-2.5 px-3 text-right">Min</th>
              <th className="py-2.5 px-3 text-right">Max</th>
              <th className="py-2.5 px-3 text-right">Mean</th>
              <th className="py-2.5 px-3 text-right">Median</th>
              <th className="py-2.5 px-3 text-right">Std</th>
              <th className="py-2.5 px-3">Sample Values</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {columns.map((c) => (
              <tr key={c.name} className="hover:bg-surface-2/60">
                <td className="py-2.5 px-3 font-medium text-fg">{c.name}</td>
                <td className="py-2.5 px-3">
                  <Badge tone={dtypeTone(c.dtype)}>{c.dtype}</Badge>
                </td>
                <td className="py-2.5 px-3 text-right tabular-nums">{formatNumber(c.non_null_count)}</td>
                <td className="py-2.5 px-3 text-right tabular-nums">
                  {c.null_count > 0 ? (
                    <span className="text-bad-text font-medium">
                      {formatNumber(c.null_count)} ({formatPct(c.null_pct)})
                    </span>
                  ) : (
                    '0'
                  )}
                </td>
                <td className="py-2.5 px-3 text-right tabular-nums">
                  {formatNumber(c.unique_count)} ({formatPct(c.unique_pct)})
                </td>
                <td className="py-2.5 px-3 text-right tabular-nums font-mono">{formatStat(c.min)}</td>
                <td className="py-2.5 px-3 text-right tabular-nums font-mono">{formatStat(c.max)}</td>
                <td className="py-2.5 px-3 text-right tabular-nums font-mono">{formatStat(c.mean)}</td>
                <td className="py-2.5 px-3 text-right tabular-nums font-mono">{formatStat(c.median)}</td>
                <td className="py-2.5 px-3 text-right tabular-nums font-mono">{formatStat(c.std)}</td>
                <td className="py-2.5 px-3 max-w-[220px] truncate text-muted font-mono">
                  {c.sample_values?.join(', ') || '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  )
}
