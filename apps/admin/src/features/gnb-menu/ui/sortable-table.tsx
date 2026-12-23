/**
 * GNB 하위 메뉴 — 정렬 테이블 (admin DnD 코어)
 */
import {
  AdminSortableDragHandle,
  AdminSortableDndShell,
  AdminSortableTableRow,
  useAdminTableDndReorder,
} from '@/shared/ui'
import { CmsDataTable } from '@/shared/ui/cms-data-table'
import type { ColumnsType } from 'antd/es/table'
import type { GnbSubMenu } from '@/entities/gnb-menu/model/types'

export function GnbMenuDragHandle() {
  return <AdminSortableDragHandle />
}

export function GnbMenuSortableTable({
  rows,
  columns,
  dragDisabled,
  onRowsReorder,
}: {
  rows: GnbSubMenu[]
  columns: ColumnsType<GnbSubMenu>
  dragDisabled?: boolean
  onRowsReorder: (reorderedRows: GnbSubMenu[]) => void
}) {
  const disabled = Boolean(dragDisabled)
  const { items, rowIds, dndContextProps } = useAdminTableDndReorder({
    rows,
    onRowsReorder,
    disabled,
  })

  return (
    <AdminSortableDndShell
      rowIds={rowIds}
      dndContextProps={dndContextProps}
      dragDisabled={disabled}
    >
      <CmsDataTable<GnbSubMenu>
        className="cms-data-table gnb-menu-table"
        rowKey="id"
        dataSource={items}
        columns={columns}
        pagination={false}
        components={{ body: { row: AdminSortableTableRow } }}
      />
    </AdminSortableDndShell>
  )
}
