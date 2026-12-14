import { useEffect, useState } from 'react'
import { useDebounce } from '../../hooks/useDebounce'
import { datasetsService } from '../../services'
import { dtypeTone } from '../../utils/format'
import { Badge } from '../common/Badge'
import { Button } from '../common/Button'
import { Card } from '../common/Card'
import { ErrorState } from '../common/ErrorState'
import { Icon } from '../common/Icons'
import { Pagination } from '../common/Pagination'
import { Spinner } from '../common/Spinner'

export function DatasetPreviewTable({ dataset }) {
  const allCols = dataset?.columns?.map((c) => c.name) || []
  const [selectedCols, setSelectedCols] = useState(allCols)
  const [colMenuOpen, setColMenuOpen] = useState(false)
  const [search, setSearch] = useState('')
  const debouncedSearch = useDebounce(search, 300)
  const [filterColumn, setFilterColumn] = useState('')
  const [filterValue, setFilterValue] = useState('')
  const debouncedFilterVal = useDebounce(filterValue, 300)
  const [sortBy, setSortBy] = useState('')
  const [sortDir, setSortDir] = useState('asc')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(25)

  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    setSelectedCols(dataset?.columns?.map((c) => c.name) || [])
    setPage(1)
    setSortBy('')
    setFilterColumn('')
    setFilterValue('')
    setSearch('')
  }, [dataset?.id])

  useEffect(() => {
    setPage(1)
  }, [debouncedSearch, filterColumn, debouncedFilterVal, sortBy, sortDir, pageSize, selectedCols])

  useEffect(() => {
    if (!dataset?.id || selectedCols.length === 0) return
    let active = true
    setLoading(true)
    setError(null)

    datasetsService
      .preview(dataset.id, {
        page,
        page_size: pageSize,
        columns: selectedCols.length === allCols.length ? undefined : selectedCols,
        search: debouncedSearch || undefined,
        sort_by: sortBy || undefined,
        sort_dir: sortBy ? sortDir : undefined,
        filter_column: filterColumn && debouncedFilterVal ? filterColumn : undefined,
        filter_value: filterColumn && debouncedFilterVal ? debouncedFilterVal : undefined,
      })
      .then((res) => {
        if (active) setData(res)
      })
      .catch((err) => {
        if (active) setError(err)
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [
    dataset?.id,
    page,
    pageSize,
    selectedCols,
    allCols.length,
    debouncedSearch,
    sortBy,
    sortDir,
    filterColumn,
    debouncedFilterVal,
  ])

  const toggleCol = (name) => {
    setSelectedCols((prev) => {
      if (prev.includes(name)) {
        if (prev.length === 1) return prev
        return prev.filter((c) => c !== name)
      }
      return allCols.filter((c) => prev.includes(c) || c === name)
    })
  }

  const handleSort = (colName) => {
    if (sortBy === colName) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortBy(colName)
      setSortDir('asc')
    }
  }

  return (
    <Card
      title="Data Explorer"
      subtitle="Server-side paginated preview (null values highlighted)"
      actions={
        <div className="relative">
          <Button variant="outline" size="sm" onClick={() => setColMenuOpen((v) => !v)}>
            Columns ({selectedCols.length}/{allCols.length})
          </Button>
          {colMenuOpen && (
            <div className="absolute right-0 mt-1.5 z-30 w-60 max-h-72 overflow-y-auto rounded-xl border border-line bg-surface p-2 shadow-lg">
              <div className="flex items-center justify-between border-b border-line pb-1.5 mb-1.5 px-1 text-xs">
                <button
                  type="button"
                  className="text-brand-text hover:underline cursor-pointer"
                  onClick={() => setSelectedCols(allCols)}
                >
                  Select all
                </button>
                <button
                  type="button"
                  className="text-muted hover:text-fg cursor-pointer"
                  onClick={() => setColMenuOpen(false)}
                >
                  Done
                </button>
              </div>
              {allCols.map((c) => (
                <label
                  key={c}
                  className="flex items-center gap-2 rounded-md px-2 py-1 text-xs hover:bg-surface-2 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={selectedCols.includes(c)}
                    onChange={() => toggleCol(c)}
                    className="accent-brand"
                  />
                  <span className="truncate">{c}</span>
                </label>
              ))}
            </div>
          )}
        </div>
      }
    >
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Icon name="search" className="w-4 h-4 text-muted absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search across all columns..."
            className="w-full rounded-lg border border-line bg-app pl-9 pr-3 py-1.5 text-sm text-fg placeholder:text-muted focus:border-brand focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-2">
          <select
            value={filterColumn}
            onChange={(e) => setFilterColumn(e.target.value)}
            aria-label="Filter column"
            className="rounded-lg border border-line bg-app px-2.5 py-1.5 text-sm text-fg"
          >
            <option value="">Filter column...</option>
            {allCols.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          {filterColumn && (
            <input
              type="text"
              value={filterValue}
              onChange={(e) => setFilterValue(e.target.value)}
              placeholder="Contains value..."
              className="w-40 rounded-lg border border-line bg-app px-2.5 py-1.5 text-sm text-fg"
            />
          )}
        </div>

        <select
          value={pageSize}
          onChange={(e) => setPageSize(Number(e.target.value))}
          aria-label="Rows per page"
          className="rounded-lg border border-line bg-app px-2.5 py-1.5 text-sm text-fg"
        >
          {[25, 50, 100, 200].map((n) => (
            <option key={n} value={n}>
              {n} rows
            </option>
          ))}
        </select>
      </div>

      {error ? (
        <ErrorState error={error} />
      ) : loading ? (
        <Spinner label="Loading preview..." />
      ) : data && data.rows.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted">No rows match the current search or filter.</p>
      ) : (
        <>
          <div className="overflow-x-auto rounded-lg border border-line">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="bg-surface-2">
                <tr className="border-b border-line">
                  <th className="py-2 px-3 text-muted font-medium w-12">#</th>
                  {data?.columns.map((col) => {
                    const active = sortBy === col.name
                    return (
                      <th
                        key={col.name}
                        onClick={() => handleSort(col.name)}
                        className="py-2 px-3 font-semibold text-fg whitespace-nowrap cursor-pointer select-none hover:bg-line/30"
                      >
                        <div className="flex items-center gap-1.5">
                          <span>{col.name}</span>
                          <Badge tone={dtypeTone(col.dtype)}>{col.dtype}</Badge>
                          <span className="text-[10px] text-muted">
                            {active ? (sortDir === 'asc' ? '▲' : '▼') : '⇅'}
                          </span>
                        </div>
                      </th>
                    )
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data?.rows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-surface-2/50">
                    <td className="py-2 px-3 text-muted tabular-nums">
                      {(page - 1) * pageSize + idx + 1}
                    </td>
                    {data.columns.map((col) => {
                      const val = row[col.name]
                      return (
                        <td key={col.name} className="py-2 px-3 max-w-[260px] truncate font-mono">
                          {val === null || val === undefined ? (
                            <span className="inline-block rounded bg-bad-soft px-1.5 py-0.5 text-[10px] font-sans font-medium text-bad-text">
                              null
                            </span>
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
          {data && (
            <Pagination
              page={page}
              pageSize={pageSize}
              total={data.total_rows}
              onPageChange={setPage}
            />
          )}
        </>
      )}
    </Card>
  )
}
