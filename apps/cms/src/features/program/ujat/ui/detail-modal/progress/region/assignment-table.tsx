import '@/shared/ui/cross-table.css'
import {
  formatRegionAssignmentTotalAssignedDays,
  getRegionAssignmentInstitutionHeaderLabel,
} from './region-assignment-options'
import { RegionAssignmentCellContent } from './assignment-cell'
import type { RegionAssignmentTableData } from './types'
import './assignment-table.css'

/**
 * 봉사자 0명일 때 표 높이를 채우는 자리표시 행 수.
 * Figma 17468:382416(배정 전)처럼 '-' 행 격자를 그리고, 화면보다 많은 행은 CSS로 잘라 세로 스크롤을 막는다.
 */
export const REGION_ASSIGNMENT_PLACEHOLDER_ROW_COUNT = 40

export function RegionAssignmentTable({ data }: { data: RegionAssignmentTableData }) {
  const { regionKey, columns, rows } = data
  const isEmpty = rows.length === 0

  return (
    <div
      className={[
        'ujat-region-assignment-table__frame',
        isEmpty ? 'ujat-region-assignment-table__frame--empty' : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="ujat-region-assignment-table__scroll">
        <div className="cross-table ujat-region-assignment-table">
          <table className="cross-table__table" aria-label={`${data.regionLabel} 지역 교육 배정`}>
            <colgroup>
              <col className="cross-table__label-col" />
              <col className="ujat-region-assignment-table__volunteer-col" />
              {columns.map(column => (
                <col key={column.id} className="ujat-region-assignment-table__schedule-col" />
              ))}
            </colgroup>
            <thead>
              <tr>
                <th
                  className="cross-table__cell cross-table__cell--corner ujat-region-assignment-table__corner-days"
                  rowSpan={2}
                  scope="col"
                >
                  총 교육일
                </th>
                <th
                  className="cross-table__cell cross-table__cell--corner ujat-region-assignment-table__corner-axis-top"
                  scope="col"
                >
                  교육 진행일
                </th>
                {columns.map(column => (
                  <th
                    key={`${column.id}-date`}
                    className="cross-table__cell cross-table__cell--column-header"
                    scope="col"
                  >
                    {column.dateLabel}
                  </th>
                ))}
              </tr>
              <tr>
                <th
                  className="cross-table__cell cross-table__cell--corner ujat-region-assignment-table__corner-axis-bottom"
                  scope="col"
                >
                  기관명 및 소재지
                </th>
                {columns.map(column => (
                  <th
                    key={`${column.id}-inst`}
                    className="cross-table__cell cross-table__cell--column-header ujat-region-assignment-table__institution-header"
                    scope="col"
                  >
                    {getRegionAssignmentInstitutionHeaderLabel(column, regionKey)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {isEmpty
                ? Array.from({ length: REGION_ASSIGNMENT_PLACEHOLDER_ROW_COUNT }, (_, rowIndex) => (
                    // 실제 봉사자 행이 아니므로 보조기기에서는 숨긴다.
                    <tr key={`placeholder-${rowIndex}`} aria-hidden="true">
                      <td className="cross-table__cell cross-table__cell--row-header ujat-region-assignment-table__days-cell">
                        -
                      </td>
                      <td className="cross-table__cell cross-table__cell--row-header ujat-region-assignment-table__name-cell">
                        -
                      </td>
                      {columns.map(column => (
                        <td
                          key={`placeholder-${rowIndex}-${column.id}`}
                          className="cross-table__cell cross-table__cell--data ujat-region-assignment-table__data-cell"
                        >
                          <RegionAssignmentCellContent cell={{ kind: 'empty' }} />
                        </td>
                      ))}
                    </tr>
                  ))
                : null}
              {rows.map(row => (
                <tr
                  key={row.id}
                  className={
                    row.isWithdrawnVolunteer ? 'ujat-region-assignment-table__row--withdrawn' : ''
                  }
                >
                  <th
                    className="cross-table__cell cross-table__cell--row-header ujat-region-assignment-table__days-cell"
                    scope="row"
                  >
                    {formatRegionAssignmentTotalAssignedDays(row.totalAssignedDays)}
                  </th>
                  <th
                    className="cross-table__cell cross-table__cell--row-header ujat-region-assignment-table__name-cell"
                    scope="row"
                  >
                    {row.name}
                  </th>
                  {row.cells.slice(0, columns.length).map((cell, cellIndex) => {
                    const column = columns[cellIndex]
                    const isBlockedCell = cell.kind === 'empty' && cell.blockedEmpty

                    return (
                      <td
                        key={`${row.id}-${column?.id ?? cellIndex}`}
                        className={[
                          'cross-table__cell',
                          'cross-table__cell--data',
                          'ujat-region-assignment-table__data-cell',
                          isBlockedCell ? 'ujat-region-assignment-table__data-cell--blocked' : '',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                      >
                        <RegionAssignmentCellContent cell={cell} />
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
