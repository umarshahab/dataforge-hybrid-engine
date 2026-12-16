import { Link, useNavigate } from 'react-router-dom'
import {
  Area,
  AreaChart,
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
import { CHART_COLORS, ChartCard, chartTooltipStyle } from '../../components/charts/ChartCard'
import { Badge } from '../../components/common/Badge'
import { Button } from '../../components/common/Button'
import { Card, MetricCard } from '../../components/common/Card'
import { EmptyState } from '../../components/common/EmptyState'
import { ErrorState } from '../../components/common/ErrorState'
import { Icon } from '../../components/common/Icons'
import { Spinner } from '../../components/common/Spinner'
import { useAsync } from '../../hooks/useAsync'
import { dashboardService } from '../../services'
import { formatBytes, formatDate, formatDuration, formatNumber, statusTone } from '../../utils/format'

export function DashboardPage() {
  const navigate = useNavigate()
  const { data, loading, error, reload } = useAsync(async () => {
    const [summary, activity] = await Promise.all([dashboardService.summary(), dashboardService.activity()])
    return { summary, activity }
  }, [])

  if (loading) return <Spinner label="Loading dashboard..." />
  if (error) return <ErrorState error={error} onRetry={reload} />

  const { summary, activity } = data

  if (!summary.has_data) {
    return (
      <EmptyState
        icon={<Icon name="datasets" className="w-6 h-6" />}
        title="Welcome to DataForge"
        description="No datasets or processing jobs exist yet. Upload a CSV dataset to start exploring, profiling, and cleaning your data."
        action={
          <Button onClick={() => navigate('/datasets')}>
            <Icon name="upload" className="w-4 h-4" />
            Upload First Dataset
          </Button>
        }
      />
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs text-muted">Live platform metrics from backend storage and job history</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="primary" size="sm" onClick={() => navigate('/datasets')}>
            <Icon name="upload" className="w-4 h-4" />
            Upload CSV
          </Button>
          <Button variant="outline" size="sm" onClick={() => navigate('/profiling')}>
            <Icon name="profiling" className="w-4 h-4" />
            Profile Dataset
          </Button>
          <Button variant="outline" size="sm" onClick={() => navigate('/cleaning')}>
            <Icon name="cleaning" className="w-4 h-4" />
            Clean Dataset
          </Button>
          <Button variant="outline" size="sm" onClick={() => navigate('/analytics')}>
            <Icon name="analytics" className="w-4 h-4" />
            Analytics
          </Button>
          <Button variant="ghost" size="sm" onClick={reload}>
            <Icon name="refresh" className="w-4 h-4" />
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <MetricCard
          label="Total Datasets"
          value={formatNumber(summary.total_datasets)}
          icon={<Icon name="datasets" className="w-5 h-5" />}
          tone="brand"
        />
        <MetricCard
          label="Records Processed"
          value={formatNumber(summary.total_records_processed)}
          hint="Completed jobs"
          icon={<Icon name="profiling" className="w-5 h-5" />}
          tone="info"
        />
        <MetricCard
          label="Storage Used"
          value={formatBytes(summary.total_storage_bytes)}
          icon={<Icon name="datasets" className="w-5 h-5" />}
          tone="warn"
        />
        <MetricCard
          label="Processing Jobs"
          value={formatNumber(summary.total_jobs)}
          icon={<Icon name="history" className="w-5 h-5" />}
          tone="brand"
        />
        <MetricCard
          label="Success Rate"
          value={summary.success_rate === null ? '—' : `${summary.success_rate}%`}
          icon={<Icon name="cleaning" className="w-5 h-5" />}
          tone="ok"
        />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <ChartCard
          title="Dataset Growth"
          subtitle="Cumulative datasets over last 30 days"
          empty={summary.dataset_growth.length === 0}
        >
          <AreaChart data={summary.dataset_growth} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" />
            <XAxis dataKey="date" tick={{ fontSize: 11, fill: 'var(--muted)' }} />
            <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'var(--muted)' }} />
            <Tooltip contentStyle={chartTooltipStyle} />
            <Area type="monotone" dataKey="cumulative" name="Total datasets" stroke="#4f46e5" fill="#4f46e5" fillOpacity={0.2} />
          </AreaChart>
        </ChartCard>

        <ChartCard
          title="Daily Processing Activity"
          subtitle="Completed vs failed jobs (last 14 days)"
          empty={activity.daily_activity.length === 0}
        >
          <BarChart data={activity.daily_activity} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" />
            <XAxis dataKey="date" tick={{ fontSize: 11, fill: 'var(--muted)' }} />
            <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'var(--muted)' }} />
            <Tooltip contentStyle={chartTooltipStyle} />
            <Bar dataKey="completed" name="Completed" stackId="a" fill="#12b76a" />
            <Bar dataKey="failed" name="Failed" stackId="a" fill="#f04438" />
            <Bar dataKey="other" name="Other" stackId="a" fill="#f79009" />
          </BarChart>
        </ChartCard>

        <ChartCard
          title="File Format Distribution"
          subtitle="Registered datasets by format"
          empty={summary.format_distribution.length === 0}
        >
          <PieChart>
            <Pie
              data={summary.format_distribution}
              dataKey="count"
              nameKey="label"
              cx="50%"
              cy="50%"
              outerRadius={80}
              label
            >
              {summary.format_distribution.map((entry, idx) => (
                <Cell key={entry.label} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
              ))}
            </Pie>
            <Tooltip contentStyle={chartTooltipStyle} />
          </PieChart>
        </ChartCard>

        <ChartCard
          title="Processing Performance"
          subtitle="Average duration (ms) per operation"
          empty={activity.performance.length === 0}
        >
          <BarChart data={activity.performance} margin={{ top: 8, right: 12, left: -8, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" />
            <XAxis dataKey="operation" tick={{ fontSize: 11, fill: 'var(--muted)' }} />
            <YAxis tick={{ fontSize: 11, fill: 'var(--muted)' }} />
            <Tooltip contentStyle={chartTooltipStyle} />
            <Bar dataKey="avg_duration_ms" name="Avg duration (ms)" fill="#0ba5ec" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ChartCard>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card
          title="Recent Datasets"
          actions={
            <Link to="/datasets" className="text-xs font-medium text-brand-text hover:underline">
              View all
            </Link>
          }
        >
          {summary.recent_datasets.length === 0 ? (
            <p className="text-xs text-muted py-4">No datasets yet.</p>
          ) : (
            <div className="divide-y divide-line">
              {summary.recent_datasets.map((ds) => (
                <div key={ds.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <div className="min-w-0">
                    <Link
                      to={`/datasets/${ds.id}`}
                      className="font-medium text-fg hover:text-brand-text truncate block"
                    >
                      {ds.original_filename}
                    </Link>
                    <p className="text-xs text-muted">
                      {formatNumber(ds.row_count)} rows · {ds.column_count} cols · {formatBytes(ds.file_size)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Badge tone={ds.kind === 'processed' ? 'brand' : 'neutral'}>{ds.kind}</Badge>
                    <Badge tone={statusTone(ds.status)}>{ds.status}</Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card
          title="Recent Processing Activities"
          actions={
            <Link to="/history" className="text-xs font-medium text-brand-text hover:underline">
              View all
            </Link>
          }
        >
          {activity.recent_jobs.length === 0 ? (
            <p className="text-xs text-muted py-4">No jobs recorded yet.</p>
          ) : (
            <div className="divide-y divide-line">
              {activity.recent_jobs.map((job) => (
                <div key={job.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-medium capitalize text-fg">{job.operation}</span>
                      <span className="text-xs text-muted truncate">{job.dataset_label || '—'}</span>
                    </div>
                    <p className="text-xs text-muted">
                      {formatDate(job.created_at)} · {formatDuration(job.duration_ms)}
                    </p>
                  </div>
                  <Badge tone={statusTone(job.status)}>{job.status}</Badge>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  )
}
