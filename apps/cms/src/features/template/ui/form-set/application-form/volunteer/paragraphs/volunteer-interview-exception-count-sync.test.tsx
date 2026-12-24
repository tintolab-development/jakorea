// @vitest-environment jsdom
import { useState, type ReactElement } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render as renderView, screen } from '@testing-library/react'
import '@testing-library/jest-dom/vitest'
import { afterEach, describe, expect, it } from 'vitest'
import { ujatVolunteerRecruitInterviewNamespace } from '@/features/program/ujat/lib/ujat-recruit-volunteer-half-overlay'
import {
  getRecruitTypedInterviewRecord,
  releaseRecruitTypedInterviewRecordBridge,
  replaceRecruitTypedInterviewRecordForControl,
  setRecruitTypedInterviewRecordBridge,
} from '@/features/program/shared/lib/recruit-typed-interview-record-bridge'
import { resetGeneralRecruitOverlayStoreForTests } from '@/features/template/ui/form-set/recruit-form/shared/general-recruit-overlay-sync'
import { VolunteerInterviewAvailableScheduleParagraph } from './volunteer-interview-available-schedule-paragraph'

/** 진행 불가일 버튼이 공휴일을 조회해 Provider가 필요하다 */
function render(ui: ReactElement) {
  const client = new QueryClient()
  return renderView(ui, {
    wrapper: ({ children }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  })
}

afterEach(() => {
  cleanup()
  setRecruitTypedInterviewRecordBridge(null)
  resetGeneralRecruitOverlayStoreForTests()
})

/** 실제 편집기처럼 단락 제목「예외 일정 추가」개수를 부모가 들고, 화면 블록 수 알림을 그대로 받는다 */
function Harness() {
  const [count, setCount] = useState(0)
  return (
    <>
      <button type="button" onClick={() => setCount(prev => prev + 1)}>
        예외 일정 추가
      </button>
      <VolunteerInterviewAvailableScheduleParagraph
        isTemplateAuthoringMode
        overlayStore="recruit"
        overlayNamespace={ujatVolunteerRecruitInterviewNamespace('h1')}
        exceptionScheduleCount={count}
        onExceptionScheduleCountChange={setCount}
      />
    </>
  )
}

function exceptionTitles() {
  return screen.queryAllByText(/^■ 예외 일정 \d+$/)
}

describe('면접 예외 일정 — 부모가 개수를 들고 있을 때 추가·삭제', () => {
  it('「예외 일정 추가」를 한 번 누르면 예외 일정이 하나만 생긴다', () => {
    render(<Harness />)
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: '예외 일정 추가' }))
    })
    expect(exceptionTitles()).toHaveLength(1)
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: '예외 일정 추가' }))
    })
    expect(exceptionTitles()).toHaveLength(2)
  })

  it('삭제를 누르면 그 예외 일정이 사라지고 다시 생기지 않는다', () => {
    render(<Harness />)
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: '예외 일정 추가' }))
    })
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: '예외 일정 추가' }))
    })
    expect(exceptionTitles()).toHaveLength(2)
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: '예외 일정 02 삭제' }))
    })
    expect(exceptionTitles()).toHaveLength(1)
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: '예외 일정 01 삭제' }))
    })
    expect(exceptionTitles()).toHaveLength(0)
  })
})

describe('면접 예외 일정 — 위저드 편집(typed 브리지)에서 모두 삭제 뒤 다시 추가', () => {
  it('2개를 추가해 모두 지운 뒤 다시 추가하면 지운 예외 일정이 되살아나지 않고 하나만 생긴다', () => {
    setRecruitTypedInterviewRecordBridge({}, null, {
      programId: 'p',
      namespace: ujatVolunteerRecruitInterviewNamespace('h1'),
      formControl: {},
    })
    render(<Harness />)
    const add = () =>
      act(() => {
        fireEvent.click(screen.getByRole('button', { name: '예외 일정 추가' }))
      })
    add()
    add()
    expect(exceptionTitles()).toHaveLength(2)
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: '예외 일정 02 삭제' }))
    })
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: '예외 일정 01 삭제' }))
    })
    expect(exceptionTitles()).toHaveLength(0)
    add()
    expect(exceptionTitles()).toHaveLength(1)
  })
})

describe('면접 예외 일정 — 초안 복원이 편집기보다 늦게 끝날 때', () => {
  it('복원값으로 브리지를 바꾸면 저장된 예외 일정 블록을 다시 읽고, 닫힐 때도 복원값을 돌려준다', () => {
    const ns = ujatVolunteerRecruitInterviewNamespace('h1')
    const formControl = {}
    const lease = setRecruitTypedInterviewRecordBridge({ [`${ns}.selectedSlotKeys`]: ['1-2'] }, null, {
      programId: 'p',
      namespace: ns,
      formControl,
    })
    render(<Harness />)
    expect(exceptionTitles()).toHaveLength(0)
    const restored = {
      [`${ns}.selectedSlotKeys`]: ['1-2'],
      [`${ns}.interviewTimeRange`]: ['2026-12-02T22:00:00.000Z', '2026-12-03T01:00:00.000Z'],
      [`${ns}.exception.111.exceptionDate`]: '2026-12-10',
      [`${ns}.exception.111.selectedSlotKeys`]: ['1-2'],
    }
    expect(replaceRecruitTypedInterviewRecordForControl({}, restored)).toBe(false)
    act(() => {
      expect(replaceRecruitTypedInterviewRecordForControl(formControl, restored)).toBe(true)
    })
    expect(exceptionTitles()).toHaveLength(1)
    expect(getRecruitTypedInterviewRecord()?.[`${ns}.interviewTimeRange`]).toEqual(
      restored[`${ns}.interviewTimeRange`]
    )
    expect(releaseRecruitTypedInterviewRecordBridge(lease)?.[`${ns}.interviewTimeRange`]).toEqual(
      restored[`${ns}.interviewTimeRange`]
    )
  })
})
