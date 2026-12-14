import { useEffect, useMemo, useState } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { CHART_COLORS, ChartCard, chartTooltipStyle } from '../charts/ChartCard'

export function ProfilingCharts({ profile }) {
  const { overview, columns } = profile

  const numericCols = useMemo(
    () => columns.filter((c) => (c.dtype === 'integer' || c.dtype === 'float') && c.histogram?.length > 0),
    [columns],
  )
  const categoricalCols = useMemo(
    () => columns.filter((c) => c.top_values?.length > 0),
    [columns],
  )

  const [histCol, setHistCol] = useState(numericCols[0]?.name || '')
  const [catCol, setCatCol] = useState(categoricalCols[0]?.name || '')

  useEffect(() => {
    if (!numericCols.some((c) => c.name === histCol)) setHistCol(numericCols[0]?.name || '')
  }, [numericCols, histCol])

  useEffect(() => {
    if (!categoricalCols.some((c) => c.name === catCol)) setCatCol(categoricalCols[0]?.name || '')
  }, [categoricalCols, catCol])

  const missingData = useMemo(
    () =>
      columns.map((c) => ({
        name: c.name,
        null_count: c.null_count,
        completeness: Number((100 - c.null_pct).toFixed(2)),
      })),
    [columns],
  )

  const dtypeData = useMemo(
    () =>
      Object.entries(overview.dtype_distribution || {}).map(([name, value]) => ({
        name,
        value,
      })),
    [overview.dtype_distribution],
  )

  const duplicateData = useMemo(
    () => [
      { name: 'Unique rows', value: overview.unique_rows ?? overview.rows - overview.duplicate_rows },
      { name: 'Duplicate rows', value: overview.duplicate_rows },
    ],
    [overview],
  )

  const selectedHist = numericCols.find((c) => c.name === histCol)
  const histData = useMemo(
    () =>
      (selectedHist?.histogram || []).map((b) => ({
        range: `${Number(b.bin_start).toFixed(1)}–${Number(b.bin_end).toFixed(1)}`,
        count: b.count,
      })),
    [selectedHist],
  )

  const selectedCat = categoricalCols.find((c) => c.name === catCol)
  const catData = useMemo(
    () =>
      (selectedCat?.top_values || []).map((v) => ({
        value: v.value.length > 18 ? `${v.value.slice(0, 18)}…` : v.value,
        count: v.count,
      })),
    [selectedCat],
  )

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      <ChartCard title="Missing Values by Column" subtitle="Null cell count per column" empty={missingData.length === 0}>
        <BarChart data={missingData} margin={{ top: 8, right: 12, left: -12, bottom: 20 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" />
          <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'var(--muted)' }} interval={0} angle={-15} textAnchor="end" />
          <YAxis tick={{ fontSize: 11, fill: 'var(--muted)' }} allowDecimals={false} />
          <Tooltip contentStyle={chartTooltipStyle} />
          <Bar dataKey="null_count" name="Missing cells" fill="#f04438" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ChartCard>

      <ChartCard title="Column Completeness (%)" subtitle="Non-null percentage per column" empty={missingData.length === 0}>
        <BarChart data={missingData} margin={{ top: 8, right: 12, left: -12, bottom: 20 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" />
          <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'var(--muted)' }} interval={0} angle={-15} textAnchor="end" />
          <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: 'var(--muted)' }} />
          <Tooltip contentStyle={chartTooltipStyle} />
          <Bar dataKey="completeness" name="Completeness %" fill="#12b76a" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ChartCard>

      <ChartCard title="Data Type Distribution" subtitle="Detected column types" empty={dtypeData.length === 0}>
        <PieChart>
          <Pie data={dtypeData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label>
            {dtypeData.map((entry, idx) => (
              <Cell key={entry.name} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
            ))}
          </Pie>
          <Tooltip contentStyle={chartTooltipStyle} />
        </PieChart>
      </ChartCard>

      <ChartCard title="Duplicate Row Analysis" subtitle="Unique vs duplicate rows" empty={overview.rows === 0}>
        <PieChart>
          <Pie data={duplicateData} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={48} outerRadius={80} label>
            <Cell fill="#12b76a" />
            <Cell fill="#f79009" />
          </Pie>
          <Tooltip contentStyle={chartTooltipStyle} />
        </PieChart>
      </ChartCard>

      <ChartCard
        title="Numeric Distribution"
        subtitle={selectedHist ? `Histogram for ${selectedHist.name}` : 'No numeric columns with distribution'}
        empty={histData.length === 0}
        emptyText="No numeric columns available for histogram."
        actions={
          numericCols.length > 0 && (
            <select
              value={histCol}
              onChange={(e) => setHistCol(e.target.value)}
              aria-label="Select numeric column"
              className="rounded-lg border border-line bg-app px-2.5 py-1 text-xs text-fg"
            >
              {numericCols.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
          )
        }
      >
        <BarChart data={histData} margin={{ top: 8, right: 12, left: -12, bottom: 20 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" />
          <XAxis dataKey="range" tick={{ fontSize: 10, fill: 'var(--muted)' }} interval={0} angle={-15} textAnchor="end" />
          <YAxis tick={{ fontSize: 11, fill: 'var(--muted)' }} allowDecimals={false} />
          <Tooltip contentStyle={chartTooltipStyle} />
          <Bar dataKey="count" name="Rows" fill="#4f46e5" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ChartCard>

      <ChartCard
        title="Category / Value Frequency"
        subtitle={selectedCat ? `Top values in ${selectedCat.name}` : 'No value frequencies'}
        empty={catData.length === 0}
        emptyText="No values available."
        actions={
          categoricalCols.length > 0 && (
            <select
              value={catCol}
              onChange={(e) => setCatCol(e.target.value)}
              aria-label="Select column for frequency"
              className="rounded-lg border border-line bg-app px-2.5 py-1 text-xs text-fg"
            >
              {categoricalCols.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
          )
        }
      >
        <BarChart data={catData} margin={{ top: 8, right: 12, left: -12, bottom: 20 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" />
          <XAxis dataKey="value" tick={{ fontSize: 10, fill: 'var(--muted)' }} interval={0} angle={-15} textAnchor="end" />
          <YAxis tick={{ fontSize: 11, fill: 'var(--muted)' }} allowDecimals={false} />
          <Tooltip contentStyle={chartTooltipStyle} />
          <Bar dataKey="count" name="Frequency" fill="#0ba5ec" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ChartCard>
    </div>
  )
}
