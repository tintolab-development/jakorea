import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import type { SchoolAffiliatedTeacherRow } from '@/types/user'
import { SchoolAffiliatedTeachersSection } from './school-affiliated-teachers-section'

vi.mock('@/shared/ui/cms-alert-modal-provider', () => ({
  useCmsAlert: () => ({ showAlert: vi.fn() }),
}))

const READONLY_TRIGGER_CLASS = 'status-dropdown-cell__status-trigger--readonly'

function renderRow(row: Partial<SchoolAffiliatedTeacherRow>): string {
  return renderToStaticMarkup(
    <SchoolAffiliatedTeachersSection
      rows={[
        {
          id: 'teacher-1',
          name: '김교사',
          assignedGrade: '-',
          phone: '-',
          email: '-',
          employmentStatus: 'TRANSFERRED',
          joinedAt: '2026-03-01T00:00:00Z',
          teacherMemberId: 10,
          ...row,
        },
      ]}
    />
  )
}

describe('소속 교사 목록 — 재직 현황 변경', () => {
  it('다른 학교로 옮긴 전근 이력 행은 태그만 표시한다', () => {
    const html = renderRow({ currentAffiliation: false })
    expect(html).toContain('전근')
    expect(html).toContain(READONLY_TRIGGER_CLASS)
  })

  it('현재 소속이면 전근 상태여도 바꿀 수 있다', () => {
    const html = renderRow({ currentAffiliation: true })
    expect(html).toContain('전근')
    expect(html).not.toContain(READONLY_TRIGGER_CLASS)
  })

  it('현재 소속 여부가 없는 이전 응답은 기존처럼 바꿀 수 있다', () => {
    expect(renderRow({})).not.toContain(READONLY_TRIGGER_CLASS)
  })
})
