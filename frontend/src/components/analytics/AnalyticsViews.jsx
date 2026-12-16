import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { dtypeTone, formatNumber, formatPct, formatStat } from '../../utils/format'
import { ChartCard, chartTooltipStyle } from '../charts/ChartCard'
import { Badge } from '../common/Badge'
import { Card, MetricCard } from '../common/Card'

export function EdaSummaryView({ data }) {
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <MetricCard label="Rows" value={formatNumber(data.rows)} tone="brand" />
        <MetricCard label="Columns" value={formatNumber(data.columns)} tone="info" />
        <MetricCard label="Numeric Columns" value={formatNumber(data.numeric_summary.length)} tone="ok" />
        <MetricCard label="Categorical / Other" value={formatNumber(data.categorical_summary.length)} tone="warn" />
      </div>

      <Card title="Numeric Descriptive Statistics" subtitle="Spread, central tendency, quartiles, skewness, and kurtosis">
        {data.numeric_summary.length === 0 ? (
          <p className="py-4 text-xs text-muted">No numeric columns in this dataset.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-line text-[11px] uppercase tracking-wider text-muted">
                  <th className="py-2 px-2.5">Column</th>
                  <th className="py-2 px-2.5 text-right">Count</th>
                  <th className="py-2 px-2.5 text-right">Missing</th>
                  <th className="py-2 px-2.5 text-right">Mean</th>
                  <th className="py-2 px-2.5 text-right">Std</th>
                  <th className="py-2 px-2.5 text-right">Min</th>
                  <th className="py-2 px-2.5 text-right">Q25</th>
                  <th className="py-2 px-2.5 text-right">Median</th>
                  <th className="py-2 px-2.5 text-right">Q75</th>
                  <th className="py-2 px-2.5 text-right">Max</th>
                  <th className="py-2 px-2.5 text-right">IQR</th>
                  <th className="py-2 px-2.5 text-right">Skew</th>
                  <th className="py-2 px-2.5 text-right">Kurt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.numeric_summary.map((c) => (
                  <tr key={c.column} className="hover:bg-surface-2/60">
                    <td className="py-2 px-2.5 font-medium text-fg whitespace-nowrap">
                      {c.column} <Badge tone={dtypeTone(c.dtype)} className="ml-1">{c.dtype}</Badge>
                    </td>
                    <td className="py-2 px-2.5 text-right tabular-nums">{formatNumber(c.count)}</td>
                    <td className="py-2 px-2.5 text-right tabular-nums">{formatNumber(c.missing_count)}</td>
                    <td className="py-2 px-2.5 text-right font-mono tabular-nums">{formatStat(c.mean)}</td>
                    <td className="py-2 px-2.5 text-right font-mono tabular-nums">{formatStat(c.std)}</td>
                    <td className="py-2 px-2.5 text-right font-mono tabular-nums">{formatStat(c.min)}</td>
                    <td className="py-2 px-2.5 text-right font-mono tabular-nums">{formatStat(c.q25)}</td>
                    <td className="py-2 px-2.5 text-right font-mono tabular-nums">{formatStat(c.median)}</td>
                    <td className="py-2 px-2.5 text-right font-mono tabular-nums">{formatStat(c.q75)}</td>
                    <td className="py-2 px-2.5 text-right font-mono tabular-nums">{formatStat(c.max)}</td>
                    <td className="py-2 px-2.5 text-right font-mono tabular-nums">{formatStat(c.iqr)}</td>
                    <td className="py-2 px-2.5 text-right font-mono tabular-nums">{formatStat(c.skewness)}</td>
                    <td className="py-2 px-2.5 text-right font-mono tabular-nums">{formatStat(c.kurtosis)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card title="Categorical & Non-Numeric Summary" subtitle="Cardinality and dominant values">
        {data.categorical_summary.length === 0 ? (
          <p className="py-4 text-xs text-muted">No categorical or date columns in this dataset.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-line text-[11px] uppercase tracking-wider text-muted">
                  <th className="py-2 px-3">Column</th>
                  <th className="py-2 px-3">Type</th>
                  <th className="py-2 px-3 text-right">Non-Null</th>
                  <th className="py-2 px-3 text-right">Missing</th>
                  <th className="py-2 px-3 text-right">Unique</th>
                  <th className="py-2 px-3">Top Value</th>
                  <th className="py-2 px-3 text-right">Top Share</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.categorical_summary.map((c) => (
                  <tr key={c.column} className="hover:bg-surface-2/60">
                    <td className="py-2 px-3 font-medium text-fg">{c.column}</td>
                    <td className="py-2 px-3">
                      <Badge tone={dtypeTone(c.dtype)}>{c.dtype}</Badge>
                    </td>
                    <td className="py-2 px-3 text-right tabular-nums">{formatNumber(c.count)}</td>
                    <td className="py-2 px-3 text-right tabular-nums">{formatNumber(c.missing_count)}</td>
                    <td className="py-2 px-3 text-right tabular-nums">{formatNumber(c.unique_count)}</td>
                    <td className="py-2 px-3 font-mono">{c.top_value ?? '—'}</td>
                    <td className="py-2 px-3 text-right tabular-nums">
                      {c.top_value ? `${formatNumber(c.top_count)} (${formatPct(c.top_pct)})` : '—'}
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

function BoxPlotVisual({ boxplot, column }) {
  if (!boxplot || boxplot.min === null || boxplot.max === null) return null
  const span = boxplot.max - boxplot.min || 1
  const pct = (v) => `${Math.max(0, Math.min(100, ((v - boxplot.min) / span) * 100)).toFixed(2)}%`
  const q25Left = ((boxplot.q25 - boxplot.min) / span) * 100
  const boxWidth = Math.max(1, ((boxplot.q75 - boxplot.q25) / span) * 100)
  const wLow = ((boxplot.whisker_low - boxplot.min) / span) * 100
  const wHigh = ((boxplot.whisker_high - boxplot.min) / span) * 100

  return (
    <Card title={`Box Plot Summary — ${column}`} subtitle={`${boxplot.outlier_count} IQR outlier(s) outside whiskers`}>
      <div className="space-y-4">
        <div className="relative h-14 flex items-center px-2">
          <div className="relative w-full h-2">
            {/* whisker line */}
            <div
              className="absolute top-1/2 -translate-y-1/2 h-0.5 bg-muted"
              style={{ left: `${wLow}%`, width: `${Math.max(0, wHigh - wLow)}%` }}
            />
            {/* whisker caps */}
            <div className="absolute top-1/2 -translate-y-1/2 h-4 w-0.5 bg-muted" style={{ left: pct(boxplot.whisker_low) }} />
            <div className="absolute top-1/2 -translate-y-1/2 h-4 w-0.5 bg-muted" style={{ left: pct(boxplot.whisker_high) }} />
            {/* IQR box */}
            <div
              className="absolute top-1/2 -translate-y-1/2 h-7 rounded border-2 border-brand bg-brand-soft"
              style={{ left: `${q25Left}%`, width: `${boxWidth}%` }}
            />
            {/* median line */}
            <div
              className="absolute top-1/2 -translate-y-1/2 h-7 w-0.5 bg-ok"
              style={{ left: pct(boxplot.median) }}
            />
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2 text-xs sm:grid-cols-6">
          {[
            ['Min', boxplot.min],
            ['Whisker Low', boxplot.whisker_low],
            ['Q25', boxplot.q25],
            ['Median', boxplot.median],
            ['Q75', boxplot.q75],
            ['Max', boxplot.max],
          ].map(([label, val]) => (
            <div key={label} className="rounded-lg border border-line bg-app p-2">
              <p className="text-[11px] text-muted">{label}</p>
              <p className="font-mono font-semibold text-fg">{formatStat(val)}</p>
            </div>
          ))}
        </div>
      </div>
    </Card>
  )
}

export function DistributionView({ data }) {
  if (data.is_numeric) {
    const chartData = data.histogram.map((b) => ({
      range: `${Number(b.bin_start).toFixed(2)}–${Number(b.bin_end).toFixed(2)}`,
      count: b.count,
    }))
    return (
      <div className="space-y-5">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
          <MetricCard label="Mean" value={formatStat(data.summary.mean)} tone="brand" />
          <MetricCard label="Median" value={formatStat(data.summary.median)} tone="ok" />
          <MetricCard label="Std Dev" value={formatStat(data.summary.std)} tone="info" />
          <MetricCard label="Skewness" value={formatStat(data.summary.skewness)} tone="warn" />
          <MetricCard label="Kurtosis" value={formatStat(data.summary.kurtosis)} tone="brand" />
        </div>
        <ChartCard title={`Histogram — ${data.column}`} subtitle={`${data.summary.count} non-null values`} empty={chartData.length === 0}>
          <BarChart data={chartData} margin={{ top: 8, right: 12, left: -12, bottom: 20 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" />
            <XAxis dataKey="range" tick={{ fontSize: 10, fill: 'var(--muted)' }} interval={0} angle={-15} textAnchor="end" />
            <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'var(--muted)' }} />
            <Tooltip contentStyle={chartTooltipStyle} />
            <Bar dataKey="count" name="Frequency" fill="#4f46e5" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ChartCard>
        <BoxPlotVisual boxplot={data.boxplot} column={data.column} />
      </div>
    )
  }

  const freqData = data.frequencies.map((f) => ({
    value: f.value.length > 20 ? `${f.value.slice(0, 20)}…` : f.value,
    count: f.count,
  }))
  return (
    <ChartCard
      title={`Value Distribution — ${data.column}`}
      subtitle={`${data.summary.unique_count} unique value(s), ${data.summary.missing_count} missing`}
      empty={freqData.length === 0}
    >
      <BarChart data={freqData} margin={{ top: 8, right: 12, left: -12, bottom: 20 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" />
        <XAxis dataKey="value" tick={{ fontSize: 10, fill: 'var(--muted)' }} interval={0} angle={-15} textAnchor="end" />
        <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'var(--muted)' }} />
        <Tooltip contentStyle={chartTooltipStyle} />
        <Bar dataKey="count" name="Count" fill="#0ba5ec" radius={[4, 4, 0, 0]} />
      </BarChart>
    </ChartCard>
  )
}

export function OutliersView({ data }) {
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
        <MetricCard label="Valid Values" value={formatNumber(data.total_valid)} tone="info" />
        <MetricCard
          label="Outliers Flagged"
          value={formatNumber(data.outlier_count)}
          hint={`${data.outlier_pct}% of valid`}
          tone={data.outlier_count > 0 ? 'bad' : 'ok'}
        />
        <MetricCard label="Lower Bound" value={formatStat(data.lower_bound)} tone="warn" />
        <MetricCard label="Upper Bound" value={formatStat(data.upper_bound)} tone="warn" />
        <MetricCard label="Actual Range" value={`${formatStat(data.min)} – ${formatStat(data.max)}`} tone="brand" />
      </div>

      <Card
        title={`Flagged Outliers — ${data.column} (${data.method.toUpperCase()}, threshold=${data.threshold})`}
        subtitle="Showing up to 50 detected outlier rows (1-based data row index)"
      >
        {data.sample_outliers.length === 0 ? (
          <p className="py-6 text-center text-xs text-muted">No outliers detected under the selected threshold.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-line text-muted uppercase tracking-wider text-[11px]">
                  <th className="py-2 px-3">Row #</th>
                  <th className="py-2 px-3 text-right">Value</th>
                  <th className="py-2 px-3">Direction</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.sample_outliers.map((o) => (
                  <tr key={o.row_index}>
                    <td className="py-2 px-3 tabular-nums text-muted">Row {o.row_index}</td>
                    <td className="py-2 px-3 text-right font-mono font-semibold text-bad-text">
                      {formatStat(o.value)}
                    </td>
                    <td className="py-2 px-3">
                      <Badge tone="bad">
                        {o.value !== null && data.upper_bound !== null && o.value > data.upper_bound
                          ? 'Above upper bound'
                          : 'Below lower bound'}
                      </Badge>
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

export function GroupByView({ data }) {
  const chartData = data.groups.map((g) => ({
    group: g.group.length > 18 ? `${g.group.slice(0, 18)}…` : g.group,
    value: g.value,
  }))
  const metricTitle = data.agg === 'count' ? 'Count' : `${data.agg.toUpperCase()}(${data.target})`

  return (
    <div className="space-y-5">
      <ChartCard
        title={`${metricTitle} by ${data.group_by}`}
        subtitle={`Showing top ${data.groups.length} of ${data.total_groups} group(s)`}
        empty={chartData.length === 0}
      >
        <BarChart data={chartData} margin={{ top: 8, right: 12, left: -8, bottom: 20 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" />
          <XAxis dataKey="group" tick={{ fontSize: 10, fill: 'var(--muted)' }} interval={0} angle={-15} textAnchor="end" />
          <YAxis tick={{ fontSize: 11, fill: 'var(--muted)' }} />
          <Tooltip contentStyle={chartTooltipStyle} />
          <Bar dataKey="value" name={metricTitle} fill="#12b76a" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ChartCard>

      <Card title="Aggregation Table">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-line text-muted uppercase tracking-wider text-[11px]">
                <th className="py-2 px-3">{data.group_by}</th>
                <th className="py-2 px-3 text-right">Rows</th>
                <th className="py-2 px-3 text-right">{metricTitle}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.groups.map((g) => (
                <tr key={g.group}>
                  <td className="py-2 px-3 font-medium text-fg">{g.group}</td>
                  <td className="py-2 px-3 text-right tabular-nums">{formatNumber(g.count)}</td>
                  <td className="py-2 px-3 text-right font-mono font-semibold tabular-nums">{formatStat(g.value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}

export function RelationshipView({ data }) {
  if (data.mode === 'scatter') {
    return (
      <div className="space-y-5">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <MetricCard label="Valid Pairs" value={formatNumber(data.pair_count)} tone="info" />
          <MetricCard label="Pearson r" value={formatStat(data.pearson_r)} tone="brand" />
          <MetricCard label="Linear Slope" value={formatStat(data.slope)} tone="ok" />
          <MetricCard label="Intercept" value={formatStat(data.intercept)} tone="warn" />
        </div>
        <ChartCard
          title={`Scatter Plot — ${data.x_column} vs ${data.y_column}`}
          subtitle={`Displaying ${data.points.length} sampled point(s)`}
          height={300}
          empty={data.points.length === 0}
        >
          <ScatterChart margin={{ top: 10, right: 16, left: -4, bottom: 10 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" />
            <XAxis type="number" dataKey="x" name={data.x_column} tick={{ fontSize: 11, fill: 'var(--muted)' }} />
            <YAxis type="number" dataKey="y" name={data.y_column} tick={{ fontSize: 11, fill: 'var(--muted)' }} />
            <Tooltip cursor={{ strokeDasharray: '3 3' }} contentStyle={chartTooltipStyle} />
            <Scatter name={`${data.x_column} vs ${data.y_column}`} data={data.points} fill="#4f46e5" />
          </ScatterChart>
        </ChartCard>
      </div>
    )
  }

  if (data.mode === 'trend') {
    return (
      <ChartCard
        title={`Trend Over ${data.x_column} — ${data.y_column}`}
        subtitle={`${data.pair_count} chronological observation(s)`}
        height={300}
        empty={data.points.length === 0}
      >
        <LineChart data={data.points} margin={{ top: 10, right: 16, left: -4, bottom: 20 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" />
          <XAxis dataKey="x" tick={{ fontSize: 10, fill: 'var(--muted)' }} angle={-15} textAnchor="end" />
          <YAxis tick={{ fontSize: 11, fill: 'var(--muted)' }} />
          <Tooltip contentStyle={chartTooltipStyle} />
          <Line type="monotone" dataKey="y" name={data.y_column} stroke="#4f46e5" strokeWidth={2} dot={{ r: 3 }} />
        </LineChart>
      </ChartCard>
    )
  }

  if (data.mode === 'grouped_numeric') {
    return (
      <div className="space-y-5">
        <ChartCard
          title={`Mean ${data.y_column} by ${data.x_column}`}
          subtitle={`${data.pair_count} valid row(s)`}
          empty={data.grouped.length === 0}
        >
          <BarChart data={data.grouped} margin={{ top: 8, right: 12, left: -8, bottom: 20 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" />
            <XAxis dataKey="category" tick={{ fontSize: 10, fill: 'var(--muted)' }} interval={0} angle={-15} textAnchor="end" />
            <YAxis tick={{ fontSize: 11, fill: 'var(--muted)' }} />
            <Tooltip contentStyle={chartTooltipStyle} />
            <Bar dataKey="mean" name={`Mean ${data.y_column}`} fill="#4f46e5" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ChartCard>
        <Card title={`Summary of ${data.y_column} by ${data.x_column}`}>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-line text-muted uppercase text-[11px]">
                  <th className="py-2 px-3">{data.x_column}</th>
                  <th className="py-2 px-3 text-right">Count</th>
                  <th className="py-2 px-3 text-right">Mean</th>
                  <th className="py-2 px-3 text-right">Median</th>
                  <th className="py-2 px-3 text-right">Min</th>
                  <th className="py-2 px-3 text-right">Max</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.grouped.map((g) => (
                  <tr key={g.category}>
                    <td className="py-2 px-3 font-medium text-fg">{g.category}</td>
                    <td className="py-2 px-3 text-right tabular-nums">{formatNumber(g.count)}</td>
                    <td className="py-2 px-3 text-right font-mono">{formatStat(g.mean)}</td>
                    <td className="py-2 px-3 text-right font-mono">{formatStat(g.median)}</td>
                    <td className="py-2 px-3 text-right font-mono">{formatStat(g.min)}</td>
                    <td className="py-2 px-3 text-right font-mono">{formatStat(g.max)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    )
  }

  const ct = data.crosstab
  return (
    <Card title={`Cross-Tabulation: ${data.x_column} × ${data.y_column}`} subtitle={`${data.pair_count} paired rows`}>
      {!ct ? (
        <p className="text-xs text-muted">No crosstab data.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-line text-muted">
                <th className="py-2 px-3">
                  {data.x_column} \ {data.y_column}
                </th>
                {ct.col_labels.map((c) => (
                  <th key={c} className="py-2 px-3 text-right font-semibold text-fg">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {ct.row_labels.map((r, i) => (
                <tr key={r}>
                  <th className="py-2 px-3 font-semibold text-fg">{r}</th>
                  {ct.counts[i].map((cnt, j) => (
                    <td key={j} className="py-2 px-3 text-right font-mono tabular-nums">
                      {formatNumber(cnt)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  )
}
