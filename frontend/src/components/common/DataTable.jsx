export function DataTable({
  columns,
  rows,
  rowKey = (row, idx) => row.id ?? idx,
  sortBy,
  sortDir,
  onSort,
  emptyText = 'No records found.',
}) {
  if (!rows || rows.length === 0) {
    return <p className="py-8 text-center text-sm text-muted">{emptyText}</p>
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-line text-xs uppercase tracking-wider text-muted">
            {columns.map((col) => {
              const sortable = Boolean(col.sortable && onSort)
              const active = sortBy === col.key
              return (
                <th
                  key={col.key}
                  className={`py-2.5 px-3 font-semibold whitespace-nowrap ${col.align === 'right' ? 'text-right' : ''} ${sortable ? 'cursor-pointer select-none hover:text-fg' : ''}`}
                  onClick={sortable ? () => onSort(col.key) : undefined}
                >
                  <span className="inline-flex items-center gap-1">
                    {col.label}
                    {sortable && (
                      <span className="text-[10px] opacity-70">
                        {active ? (sortDir === 'asc' ? '▲' : '▼') : '⇅'}
                      </span>
                    )}
                  </span>
                </th>
              )
            })}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((row, idx) => (
            <tr key={rowKey(row, idx)} className="hover:bg-surface-2/60 transition-colors">
              {columns.map((col) => (
                <td
                  key={col.key}
                  className={`py-2.5 px-3 align-middle ${col.align === 'right' ? 'text-right' : ''} ${col.className || ''}`}
                >
                  {col.render ? col.render(row) : row[col.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
