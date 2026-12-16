// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import type { AssignmentSubmissionTableRow } from '../model/school-detail-types'
import {
  AssignmentSubmissionHistoryTable,
  mapAssignmentSubmissionRowsWithNo,
  useAssignmentSubmissionHistoryColumns,
} from './assignment-submission-history-table'

if (typeof window !== 'undefined' && !window.matchMedia) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => undefined,
      removeListener: () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      dispatchEvent: () => false,
    }),
  })
}
if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver
}

const baseRow: AssignmentSubmissionTableRow = {
  id: 'row-1',
  roundNumber: 1,
  teamRole: 'individual',
  teamName: '-',
  educationDateLabel: '2026. 12. 01 (화)',
  assignmentPeriodLabel: '26. 12. 01 (화) ~ 26. 12. 07 (월)',
  lectureProgress: 'completed',
  submissionStatus: 'submitted',
  canViewAssignment: true,
  formResponseId: 5001,
}

function Harness({ rows }: { rows: AssignmentSubmissionTableRow[] }) {
  const columns = useAssignmentSubmissionHistoryColumns({
    isRemoteDetail: true,
    openTeamRoleDropdownRowId: null,
    onTeamRoleDropdownOpenChange: () => {},
    onTeamRoleChange: () => {},
    onDownloadFile: () => {},
  })
  return (
    <AssignmentSubmissionHistoryTable
      rows={mapAssignmentSubmissionRowsWithNo(rows)}
      columns={columns}
    />
  )
}

afterEach(cleanup)

describe('회원 상세 과제 및 설문 제출 내역 — 조회 전용', () => {
  it('제출 행에 응답 id가 있어도 [피드백 작성]을 두지 않는다', () => {
    render(
      <Harness
        rows={[
          baseRow,
          {
            ...baseRow,
            id: 'row-2',
            roundNumber: 2,
            submissionItems: [{ kind: 'file', fileName: '과제.pdf', submissionFileId: 1 }],
          },
        ]}
      />
    )
    expect(screen.queryByRole('button', { name: '피드백 작성' })).toBeNull()
    expect(screen.getByText('제출 완료')).toBeTruthy()
    expect(screen.getByText('과제.pdf')).toBeTruthy()
  })
})
