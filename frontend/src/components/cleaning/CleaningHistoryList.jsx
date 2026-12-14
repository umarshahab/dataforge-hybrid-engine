import { Link } from 'react-router-dom'
import { formatDate, formatNumber } from '../../utils/format'
import { Badge } from '../common/Badge'
import { Card } from '../common/Card'

export function CleaningHistoryList({ items, currentDatasetId }) {
  return (
    <Card title="Cleaning History" subtitle="Past cleaning runs involving this dataset">
      {!items || items.length === 0 ? (
        <p className="py-6 text-center text-xs text-muted">No cleaning history recorded for this dataset yet.</p>
      ) : (
        <div className="space-y-3">
          {items.map((item) => {
            const isResult = item.result_dataset_id === currentDatasetId
            return (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-app p-3 text-xs"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge tone={isResult ? 'ok' : 'brand'}>
                      {isResult ? 'Produced this dataset' : 'Created processed dataset'}
                    </Badge>
                    {item.operations.map((o, idx) => (
                      <Badge key={idx}>{o.type}</Badge>
                    ))}
                  </div>
                  <p className="text-muted">
                    Rows: <strong className="text-fg">{formatNumber(item.rows_before)}</strong> →{' '}
                    <strong className="text-fg">{formatNumber(item.rows_after)}</strong> · Values changed:{' '}
                    <strong className="text-fg">{formatNumber(item.values_changed)}</strong> · {formatDate(item.created_at)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {item.source_dataset_id && item.source_dataset_id !== currentDatasetId && (
                    <Link
                      to={`/datasets/${item.source_dataset_id}`}
                      className="text-brand-text hover:underline font-medium"
                    >
                      Source Dataset
                    </Link>
                  )}
                  {item.result_dataset_id && item.result_dataset_id !== currentDatasetId && (
                    <Link
                      to={`/datasets/${item.result_dataset_id}`}
                      className="text-brand-text hover:underline font-medium"
                    >
                      Result Dataset
                    </Link>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </Card>
  )
}
