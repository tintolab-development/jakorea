/** @vitest-environment jsdom */
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { REGION_ASSIGNMENT_PLACEHOLDER_ROW_COUNT, RegionAssignmentTable } from './assignment-table'
import type { RegionAssignmentTableData } from './types'

afterEach(() => cleanup())

/** 백엔드 날짜 열(기관 없음): scheduleId·기관 null, educationSlots [] */
function dateOnlyTable(rows: RegionAssignmentTableData['rows']): RegionAssignmentTableData {
  return {
    regionKey: 'seoul',
    regionLabel: '서울',
    volunteerCount: rows.length,
    columns: [
      {
        id: 'date:2027-04-02',
        educationStartAt: '2027-04-02T00:00:00+09:00',
        dateLabel: '4월 2일',
        isoDate: '2027-04-02',
        institutionName: '-',
        location: '-',
        classSlots: [],
      },
      {
        id: 'date:2027-04-09',
        educationStartAt: '2027-04-09T00:00:00+09:00',
        dateLabel: '4월 9일',
        isoDate: '2027-04-09',
        institutionName: '-',
        location: '-',
        classSlots: [],
      },
    ],
    rows,
  }
}

describe('RegionAssignmentTable', () => {
  it("봉사자 0명이면 헤더·날짜 열과 함께 시안처럼 '-' 자리표시 행 격자를 그린다", () => {
    const { container } = render(<RegionAssignmentTable data={dateOnlyTable([])} />)

    expect(screen.getByText('4월 2일')).toBeTruthy()
    expect(screen.getByText('4월 9일')).toBeTruthy()
    expect(screen.getByText('기관명 및 소재지')).toBeTruthy()
    expect(container.querySelector('.ujat-region-assignment-table__frame--empty')).toBeTruthy()

    const rows = container.querySelectorAll('tbody tr')
    expect(rows).toHaveLength(REGION_ASSIGNMENT_PLACEHOLDER_ROW_COUNT)
    rows.forEach(row => {
      // 실제 봉사자 행이 아니므로 보조기기에서 숨긴다.
      expect(row.getAttribute('aria-hidden')).toBe('true')
      // 총 교육일·봉사자명 2칸 + 날짜 열 2칸, 모두 '-'
      const cells = row.querySelectorAll('td')
      expect(cells).toHaveLength(4)
      cells.forEach(cell => expect(cell.textContent).toBe('-'))
    })
    expect(screen.queryByText('등록된 데이터가 없습니다')).toBeNull()
  })

  it('봉사자가 있으면 자리표시 행 없이 행마다 열 수만큼 셀을 그린다', () => {
    const { container } = render(
      <RegionAssignmentTable
        data={dateOnlyTable([
          {
            id: '1',
            name: '홍길동',
            totalAssignedDays: 0,
            cells: [{ kind: 'empty' }, { kind: 'empty' }],
          },
        ])}
      />
    )

    expect(container.querySelector('.ujat-region-assignment-table__frame--empty')).toBeNull()
    expect(container.querySelectorAll('tbody tr')).toHaveLength(1)
    const row = container.querySelector('tbody tr')
    expect(row?.querySelectorAll('td')).toHaveLength(2)
  })
})
