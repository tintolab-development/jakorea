/**
 * 후원사 — 정렬 테이블 (admin DnD 코어)
 */
import {
  AdminSortableDragHandle,
  AdminSortableDndShell,
  AdminSortableTableRow,
  useAdminTableDndReorder,
} from '@/shared/ui'
import { CmsDataTable } from '@/shared/ui/cms-data-table'
import type { ColumnsType, TablePaginationConfig, TableProps } from 'antd/es/table'
import type { CorporatePartner } from '@/entities/corporate-partner/model/types'

export function CorporatePartnerDragHandle() {
  return <AdminSortableDragHandle />
}

export function CorporatePartnersSortableTable({
  rows,
  columns,
  loading,
  rowSelection,
  onRowsReorder,
  locale,
  disabled = false,
  pagination = false,
}: {
  rows: CorporatePartner[]
  columns: ColumnsType<CorporatePartner>
  loading?: boolean
  rowSelection?: TableProps<CorporatePartner>['rowSelection']
  onRowsReorder: (reorderedRows: CorporatePartner[], move: { movedId: string; overId: string }) => void
  locale?: TableProps<CorporatePartner>['locale']
  disabled?: boolean
  pagination?: TablePaginationConfig | false
}) {
  const { items, rowIds, dndContextProps } = useAdminTableDndReorder({
    rows,
    onRowsReorder,
    disabled,
  })

  return (
    <AdminSortableDndShell rowIds={rowIds} dndContextProps={dndContextProps}>
      <CmsDataTable<CorporatePartner>
        className="cms-data-table corporate-partner-table"
        rowKey="id"
        loading={loading}
        dataSource={items}
        columns={columns}
        pagination={pagination}
        rowSelection={rowSelection}
        locale={locale}
        components={{ body: { row: AdminSortableTableRow } }}
      />
    </AdminSortableDndShell>
  )
}
