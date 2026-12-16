import { Card } from '../common/Card'

function cellStyle(value) {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return { backgroundColor: 'var(--surface-2)', color: 'var(--muted)' }
  }
  const abs = Math.min(1, Math.abs(value))
  const alpha = (0.12 + abs * 0.65).toFixed(2)
  const bg = value >= 0 ? `rgba(79, 70, 229, ${alpha})` : `rgba(240, 68, 56, ${alpha})`
  return {
    backgroundColor: bg,
    color: abs > 0.5 ? '#ffffff' : 'var(--fg)',
  }
}

export function CorrelationHeatmap({ data }) {
  const { columns, matrix, top_pairs, method } = data

  return (
    <div className="space-y-5">
      <Card
        title={`Correlation Heatmap (${method})`}
        subtitle="Blue = positive correlation, Red = negative correlation"
      >
        <div className="overflow-x-auto">
          <table className="border-collapse text-xs">
            <thead>
              <tr>
                <th className="p-2 text-left text-muted font-medium" />
                {columns.map((c) => (
                  <th key={c} className="p-2 text-center font-semibold text-fg whitespace-nowrap">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {columns.map((rowCol, i) => (
                <tr key={rowCol}>
                  <th className="p-2 text-left font-semibold text-fg whitespace-nowrap">{rowCol}</th>
                  {columns.map((colCol, j) => {
                    const val = matrix[i]?.[j]
                    return (
                      <td
                        key={colCol}
                        style={cellStyle(val)}
                        className="h-11 min-w-[68px] border border-surface text-center font-mono font-semibold tabular-nums rounded-sm"
                        title={`${rowCol} vs ${colCol}: ${val ?? 'N/A'}`}
                      >
                        {val === null || val === undefined ? '—' : val.toFixed(2)}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card title="Strongest Pairwise Correlations" subtitle="Sorted by absolute correlation magnitude">
        {top_pairs.length === 0 ? (
          <p className="text-xs text-muted py-4">No pairwise correlations available.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-line text-muted uppercase tracking-wider text-[11px]">
                  <th className="py-2 px-3">Column A</th>
                  <th className="py-2 px-3">Column B</th>
                  <th className="py-2 px-3 text-right">Correlation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {top_pairs.slice(0, 15).map((p) => (
                  <tr key={`${p.col_a}-${p.col_b}`}>
                    <td className="py-2 px-3 font-medium text-fg">{p.col_a}</td>
                    <td className="py-2 px-3 font-medium text-fg">{p.col_b}</td>
                    <td
                      className={`py-2 px-3 text-right font-mono font-semibold tabular-nums ${
                        p.correlation >= 0 ? 'text-brand-text' : 'text-bad-text'
                      }`}
                    >
                      {p.correlation.toFixed(4)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  )
}
