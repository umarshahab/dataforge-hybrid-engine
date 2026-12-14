import { ResponsiveContainer } from 'recharts'
import { Card } from '../common/Card'

export const CHART_COLORS = ['#4f46e5', '#12b76a', '#f79009', '#0ba5ec', '#f04438', '#8b5cf6', '#14b8a6']

export function ChartCard({ title, subtitle, actions, height = 240, empty, emptyText = 'No chart data available.', children }) {
  return (
    <Card title={title} subtitle={subtitle} actions={actions}>
      {empty ? (
        <div className="flex items-center justify-center text-xs text-muted" style={{ height }}>
          {emptyText}
        </div>
      ) : (
        <div style={{ width: '100%', height }}>
          <ResponsiveContainer width="100%" height="100%">
            {children}
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  )
}

export const chartTooltipStyle = {
  backgroundColor: 'var(--surface)',
  borderColor: 'var(--line)',
  borderRadius: '0.5rem',
  color: 'var(--fg)',
  fontSize: '12px',
}
