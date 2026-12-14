import { Badge } from '../common/Badge'
import { Button } from '../common/Button'

export const OPERATION_META = [
  { type: 'trim_whitespace', label: 'Trim Whitespace', desc: 'Strip leading and trailing spaces' },
  { type: 'remove_empty_rows', label: 'Remove Empty Rows', desc: 'Drop rows where all cells are missing' },
  { type: 'remove_duplicates', label: 'Remove Duplicates', desc: 'Deduplicate rows on all or selected columns' },
  { type: 'handle_missing', label: 'Handle Missing Values', desc: 'Drop or impute missing cells' },
  { type: 'normalize_column_names', label: 'Normalize Column Names', desc: 'Convert headers to snake_case' },
  { type: 'rename_columns', label: 'Rename Columns', desc: 'Map old column names to new names' },
  { type: 'drop_columns', label: 'Drop Columns', desc: 'Remove selected columns' },
  { type: 'convert_type', label: 'Convert Data Type', desc: 'Cast column values to target type' },
  { type: 'filter_rows', label: 'Filter Rows', desc: 'Keep only rows matching a condition' },
  { type: 'replace_values', label: 'Replace Values', desc: 'Find and replace exact or partial text' },
]

export function defaultOperation(type, columns = []) {
  const firstCol = columns[0]?.name || ''
  switch (type) {
    case 'remove_duplicates':
      return { type, subset: [], keep: 'first' }
    case 'remove_empty_rows':
    case 'normalize_column_names':
      return { type }
    case 'trim_whitespace':
      return { type, columns: [] }
    case 'drop_columns':
      return { type, columns: firstCol ? [firstCol] : [] }
    case 'rename_columns':
      return { type, oldName: firstCol, newName: firstCol ? `${firstCol}_renamed` : '' }
    case 'handle_missing':
      return { type, strategy: 'drop_rows', columns: [], value: '' }
    case 'convert_type':
      return { type, column: firstCol, to: 'float' }
    case 'filter_rows':
      return { type, column: firstCol, operator: 'not_missing', value: '' }
    case 'replace_values':
      return { type, find: '', replace: '', columns: [], match: 'exact' }
    default:
      return { type }
  }
}

export function serializeOperation(op) {
  switch (op.type) {
    case 'remove_duplicates':
      return {
        type: op.type,
        subset: op.subset?.length ? op.subset : null,
        keep: op.keep || 'first',
      }
    case 'remove_empty_rows':
    case 'normalize_column_names':
      return { type: op.type }
    case 'trim_whitespace':
      return { type: op.type, columns: op.columns?.length ? op.columns : null }
    case 'drop_columns':
      return { type: op.type, columns: op.columns || [] }
    case 'rename_columns':
      return {
        type: op.type,
        mapping: op.oldName ? { [op.oldName]: op.newName ?? '' } : {},
      }
    case 'handle_missing':
      return {
        type: op.type,
        strategy: op.strategy,
        columns: op.columns?.length ? op.columns : null,
        value: op.strategy === 'constant' ? op.value ?? '' : null,
      }
    case 'convert_type':
      return { type: op.type, column: op.column, to: op.to }
    case 'filter_rows':
      return {
        type: op.type,
        column: op.column,
        operator: op.operator,
        value: op.operator === 'is_missing' || op.operator === 'not_missing' ? null : op.value ?? '',
      }
    case 'replace_values':
      return {
        type: op.type,
        find: op.find ?? '',
        replace: op.replace ?? '',
        columns: op.columns?.length ? op.columns : null,
        match: op.match || 'exact',
      }
    default:
      return op
  }
}

function ColumnMultiSelect({ columns, selected = [], onChange, emptyHint = 'All columns' }) {
  const toggle = (name) => {
    if (selected.includes(name)) onChange(selected.filter((c) => c !== name))
    else onChange([...selected, name])
  }

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-[11px] text-muted">
        <span>{selected.length === 0 ? emptyHint : `${selected.length} selected`}</span>
        {selected.length > 0 && (
          <button type="button" onClick={() => onChange([])} className="text-brand-text hover:underline cursor-pointer">
            Clear
          </button>
        )}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {columns.map((c) => {
          const active = selected.includes(c.name)
          return (
            <button
              key={c.name}
              type="button"
              onClick={() => toggle(c.name)}
              className={`rounded-md border px-2 py-0.5 text-xs transition-colors cursor-pointer ${
                active
                  ? 'border-brand bg-brand-soft text-brand-text font-medium'
                  : 'border-line bg-app text-muted hover:text-fg'
              }`}
            >
              {c.name}
            </button>
          )
        })}
      </div>
    </div>
  )
}

export function OperationCard({ op, index, total, columns, onChange, onMove, onRemove }) {
  const meta = OPERATION_META.find((m) => m.type === op.type)

  const patch = (fields) => onChange(index, { ...op, ...fields })

  return (
    <div className="rounded-xl border border-line bg-surface p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Badge tone="brand">#{index + 1}</Badge>
          <div>
            <p className="text-sm font-semibold text-fg">{meta?.label || op.type}</p>
            {meta?.desc && <p className="text-xs text-muted">{meta.desc}</p>}
          </div>
        </div>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="sm" disabled={index === 0} onClick={() => onMove(index, -1)}>
            ↑
          </Button>
          <Button variant="ghost" size="sm" disabled={index === total - 1} onClick={() => onMove(index, 1)}>
            ↓
          </Button>
          <Button variant="ghost" size="sm" onClick={() => onRemove(index)} className="text-bad-text">
            Remove
          </Button>
        </div>
      </div>

      {op.type === 'trim_whitespace' && (
        <ColumnMultiSelect
          columns={columns}
          selected={op.columns || []}
          onChange={(cols) => patch({ columns: cols })}
          emptyHint="All columns (leave empty for all)"
        />
      )}

      {op.type === 'remove_duplicates' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <label className="text-xs font-medium text-muted">Keep row:</label>
            <select
              value={op.keep}
              onChange={(e) => patch({ keep: e.target.value })}
              className="rounded-lg border border-line bg-app px-2.5 py-1.5 text-xs text-fg"
            >
              <option value="first">First occurrence</option>
              <option value="last">Last occurrence</option>
            </select>
          </div>
          <ColumnMultiSelect
            columns={columns}
            selected={op.subset || []}
            onChange={(cols) => patch({ subset: cols })}
            emptyHint="Subset: all columns (click columns to limit)"
          />
        </div>
      )}

      {op.type === 'drop_columns' && (
        <ColumnMultiSelect
          columns={columns}
          selected={op.columns || []}
          onChange={(cols) => patch({ columns: cols })}
          emptyHint="Select at least 1 column to drop"
        />
      )}

      {op.type === 'rename_columns' && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-xs text-muted mb-1">Column</label>
            <select
              value={op.oldName}
              onChange={(e) => patch({ oldName: e.target.value })}
              className="w-full rounded-lg border border-line bg-app px-2.5 py-1.5 text-xs text-fg"
            >
              {columns.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-muted mb-1">New name</label>
            <input
              type="text"
              value={op.newName}
              onChange={(e) => patch({ newName: e.target.value })}
              placeholder="new_column_name"
              className="w-full rounded-lg border border-line bg-app px-2.5 py-1.5 text-xs text-fg"
            />
          </div>
        </div>
      )}

      {op.type === 'handle_missing' && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs text-muted mb-1">Strategy</label>
              <select
                value={op.strategy}
                onChange={(e) => patch({ strategy: e.target.value })}
                className="w-full rounded-lg border border-line bg-app px-2.5 py-1.5 text-xs text-fg"
              >
                <option value="drop_rows">Drop rows with missing</option>
                <option value="drop_columns">Drop columns with missing</option>
                <option value="mean">Fill with mean (numeric)</option>
                <option value="median">Fill with median (numeric)</option>
                <option value="mode">Fill with mode (most frequent)</option>
                <option value="constant">Fill with constant value</option>
                <option value="ffill">Forward fill</option>
                <option value="bfill">Backward fill</option>
              </select>
            </div>
            {op.strategy === 'constant' && (
              <div>
                <label className="block text-xs text-muted mb-1">Constant value</label>
                <input
                  type="text"
                  value={op.value}
                  onChange={(e) => patch({ value: e.target.value })}
                  placeholder="e.g. 0 or unknown"
                  className="w-full rounded-lg border border-line bg-app px-2.5 py-1.5 text-xs text-fg"
                />
              </div>
            )}
          </div>
          <ColumnMultiSelect
            columns={columns}
            selected={op.columns || []}
            onChange={(cols) => patch({ columns: cols })}
            emptyHint="Target columns: all applicable"
          />
        </div>
      )}

      {op.type === 'convert_type' && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-xs text-muted mb-1">Column</label>
            <select
              value={op.column}
              onChange={(e) => patch({ column: e.target.value })}
              className="w-full rounded-lg border border-line bg-app px-2.5 py-1.5 text-xs text-fg"
            >
              {columns.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name} ({c.dtype})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-muted mb-1">Target type</label>
            <select
              value={op.to}
              onChange={(e) => patch({ to: e.target.value })}
              className="w-full rounded-lg border border-line bg-app px-2.5 py-1.5 text-xs text-fg"
            >
              <option value="integer">integer</option>
              <option value="float">float</option>
              <option value="string">string</option>
              <option value="boolean">boolean</option>
              <option value="datetime">datetime</option>
            </select>
          </div>
        </div>
      )}

      {op.type === 'filter_rows' && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label className="block text-xs text-muted mb-1">Column</label>
            <select
              value={op.column}
              onChange={(e) => patch({ column: e.target.value })}
              className="w-full rounded-lg border border-line bg-app px-2.5 py-1.5 text-xs text-fg"
            >
              {columns.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-muted mb-1">Keep rows where</label>
            <select
              value={op.operator}
              onChange={(e) => patch({ operator: e.target.value })}
              className="w-full rounded-lg border border-line bg-app px-2.5 py-1.5 text-xs text-fg"
            >
              <option value="not_missing">Is not missing</option>
              <option value="is_missing">Is missing</option>
              <option value="eq">Equals (=)</option>
              <option value="ne">Not equals (!=)</option>
              <option value="gt">Greater than (&gt;)</option>
              <option value="gte">Greater or equal (&gt;=)</option>
              <option value="lt">Less than (&lt;)</option>
              <option value="lte">Less or equal (&lt;=)</option>
              <option value="contains">Contains text</option>
              <option value="not_contains">Does not contain</option>
            </select>
          </div>
          {op.operator !== 'is_missing' && op.operator !== 'not_missing' && (
            <div>
              <label className="block text-xs text-muted mb-1">Value</label>
              <input
                type="text"
                value={op.value}
                onChange={(e) => patch({ value: e.target.value })}
                placeholder="Comparison value"
                className="w-full rounded-lg border border-line bg-app px-2.5 py-1.5 text-xs text-fg"
              />
            </div>
          )}
        </div>
      )}

      {op.type === 'replace_values' && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-xs text-muted mb-1">Find</label>
              <input
                type="text"
                value={op.find}
                onChange={(e) => patch({ find: e.target.value })}
                placeholder="Text to find"
                className="w-full rounded-lg border border-line bg-app px-2.5 py-1.5 text-xs text-fg"
              />
            </div>
            <div>
              <label className="block text-xs text-muted mb-1">Replace with</label>
              <input
                type="text"
                value={op.replace}
                onChange={(e) => patch({ replace: e.target.value })}
                placeholder="Replacement (blank allowed)"
                className="w-full rounded-lg border border-line bg-app px-2.5 py-1.5 text-xs text-fg"
              />
            </div>
            <div>
              <label className="block text-xs text-muted mb-1">Match mode</label>
              <select
                value={op.match}
                onChange={(e) => patch({ match: e.target.value })}
                className="w-full rounded-lg border border-line bg-app px-2.5 py-1.5 text-xs text-fg"
              >
                <option value="exact">Exact cell match</option>
                <option value="contains">Substring contains</option>
              </select>
            </div>
          </div>
          <ColumnMultiSelect
            columns={columns}
            selected={op.columns || []}
            onChange={(cols) => patch({ columns: cols })}
            emptyHint="Target columns: all columns"
          />
        </div>
      )}
    </div>
  )
}
