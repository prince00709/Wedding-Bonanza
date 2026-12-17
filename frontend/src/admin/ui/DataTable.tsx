import type { ReactNode } from 'react'
import { Icon } from './Icon'
import { Checkbox, ErrorState, SkeletonRows } from './kit'

export interface Column<T> {
  key: string
  header: ReactNode
  render: (row: T) => ReactNode
  sortKey?: string
  align?: 'start' | 'end' | 'center'
  width?: string
  /** Hidden in the stacked mobile layout. */
  hideOnMobile?: boolean
  /** Rendered as the stacked card's headline on mobile. */
  primary?: boolean
}

interface DataTableProps<T, Id extends string | number> {
  columns: Column<T>[]
  rows: T[] | undefined
  rowKey: (row: T) => Id
  loading?: boolean
  initial?: boolean
  error?: string | null
  onRetry?: () => void
  empty?: ReactNode
  sort?: string
  dir?: string
  onSort?: (key: string) => void
  selection?: {
    selected: Set<Id>
    toggle: (id: Id) => void
    toggleAll: () => void
    allSelected: boolean
  }
  onRowClick?: (row: T) => void
  rowActions?: (row: T) => ReactNode
  activeKey?: Id | null
  caption: string
}

export function DataTable<T, Id extends string | number = string | number>({
  columns,
  rows,
  rowKey,
  loading,
  initial,
  error,
  onRetry,
  empty,
  sort,
  dir,
  onSort,
  selection,
  onRowClick,
  rowActions,
  activeKey,
  caption,
}: DataTableProps<T, Id>) {
  if (error && !rows?.length) return <ErrorState message={error} onRetry={onRetry} />
  if (initial || (!rows && loading)) return <SkeletonRows cols={Math.min(columns.length, 6)} />

  const list = rows ?? []
  if (!list.length) return <>{empty}</>

  const someSelected = selection ? list.some((r) => selection.selected.has(rowKey(r))) : false

  return (
    <div className={`a-table-wrap${loading ? ' is-refreshing' : ''}`} aria-busy={loading || undefined}>
      <table className="a-table">
        <caption className="a-sr">{caption}</caption>
        <thead>
          <tr>
            {selection && (
              <th className="a-table__check" scope="col">
                <Checkbox checked={selection.allSelected} indeterminate={someSelected} onChange={selection.toggleAll} label="Select all rows on this page" />
              </th>
            )}
            {columns.map((col) => {
              const active = col.sortKey && sort === col.sortKey
              return (
                <th
                  key={col.key}
                  scope="col"
                  style={{ width: col.width }}
                  className={`${col.align ? `is-${col.align}` : ''}${col.hideOnMobile ? ' a-hide-sm' : ''}`}
                  aria-sort={active ? (dir === 'asc' ? 'ascending' : 'descending') : undefined}
                >
                  {col.sortKey && onSort ? (
                    <button type="button" className={`a-th-sort${active ? ' is-active' : ''}`} onClick={() => onSort(col.sortKey!)}>
                      {col.header}
                      <Icon name={active ? (dir === 'asc' ? 'chevronUp' : 'chevronDown') : 'sort'} />
                    </button>
                  ) : (
                    col.header
                  )}
                </th>
              )
            })}
            {rowActions && (
              <th scope="col" className="a-table__actions">
                <span className="a-sr">Actions</span>
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {list.map((row) => {
            const id = rowKey(row)
            const isSelected = selection?.selected.has(id)
            return (
              <tr
                key={id}
                className={`${onRowClick ? 'is-clickable' : ''}${isSelected ? ' is-selected' : ''}${activeKey === id ? ' is-active' : ''}`}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                onKeyDown={
                  onRowClick
                    ? (e) => {
                        if ((e.key === 'Enter' || e.key === ' ') && e.target === e.currentTarget) {
                          e.preventDefault()
                          onRowClick(row)
                        }
                      }
                    : undefined
                }
                tabIndex={onRowClick ? 0 : undefined}
              >
                {selection && (
                  <td className="a-table__check">
                    <Checkbox checked={Boolean(isSelected)} onChange={() => selection.toggle(id)} label="Select row" />
                  </td>
                )}
                {columns.map((col) => (
                  <td
                    key={col.key}
                    data-label={typeof col.header === 'string' ? col.header : undefined}
                    className={`${col.align ? `is-${col.align}` : ''}${col.hideOnMobile ? ' a-hide-sm' : ''}${col.primary ? ' is-primary' : ''}`}
                  >
                    {col.render(row)}
                  </td>
                ))}
                {rowActions && (
                  <td className="a-table__actions" onClick={(e) => e.stopPropagation()}>
                    {rowActions(row)}
                  </td>
                )}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
