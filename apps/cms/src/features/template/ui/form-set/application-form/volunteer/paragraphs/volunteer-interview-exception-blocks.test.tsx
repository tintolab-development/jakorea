// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import '@testing-library/jest-dom/vitest'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ujatVolunteerRecruitInterviewNamespace } from '@/features/program/ujat/lib/ujat-recruit-volunteer-half-overlay'
import { getGeneralRecruitOverlayRecord, resetGeneralRecruitOverlayStoreForTests } from '@/features/template/ui/form-set/recruit-form/shared/general-recruit-overlay-sync'
import { VolunteerInterviewAvailableScheduleParagraph } from './volunteer-interview-available-schedule-paragraph'

afterEach(() => {
  cleanup()
  resetGeneralRecruitOverlayStoreForTests()
})

const h1 = ujatVolunteerRecruitInterviewNamespace('h1')
const h2 = ujatVolunteerRecruitInterviewNamespace('h2')

function exceptionKeys(namespace: string): string[] {
  return Object.keys(getGeneralRecruitOverlayRecord()).filter(key =>
    key.startsWith(`${namespace}.exception.`)
  )
}

function renderParagraph(props: {
  namespace: string
  count: number
  onCountChange: (count: number) => void
}) {
  return (
    <VolunteerInterviewAvailableScheduleParagraph
      isTemplateAuthoringMode
      overlayStore="recruit"
      overlayNamespace={props.namespace}
      exceptionScheduleCount={props.count}
      onExceptionScheduleCountChange={props.onCountChange}
    />
  )
}

describe('면접 예외 일정 — 탭 이동·반기 전환 시 자동 추가 방지', () => {
  it('상반기에서 추가한 예외 일정이 하반기로 바꿔도 하반기에 생기지 않는다', () => {
    const onCountChange = vi.fn()
    const view = render(renderParagraph({ namespace: h1, count: 0, onCountChange }))
    view.rerender(renderParagraph({ namespace: h1, count: 1, onCountChange }))
    expect(screen.getByText('■ 예외 일정 01')).toBeInTheDocument()

    view.rerender(renderParagraph({ namespace: h2, count: 1, onCountChange }))

    expect(screen.queryByText('■ 예외 일정 01')).not.toBeInTheDocument()
    expect(exceptionKeys(h2)).toEqual([])
    expect(onCountChange).toHaveBeenLastCalledWith(0)
  })

  it('예외 일정을 지우면 개수를 줄여 다시 그릴 때 빈 블록을 만들지 않는다', () => {
    const onCountChange = vi.fn()
    const view = render(renderParagraph({ namespace: h1, count: 0, onCountChange }))
    view.rerender(renderParagraph({ namespace: h1, count: 1, onCountChange }))

    act(() => {
      fireEvent.click(screen.getByRole('button', { name: '예외 일정 01 삭제' }))
    })

    expect(screen.queryByText('■ 예외 일정 01')).not.toBeInTheDocument()
    expect(onCountChange).toHaveBeenLastCalledWith(0)
    expect(exceptionKeys(h1)).toEqual([])

    view.unmount()
    render(renderParagraph({ namespace: h1, count: 1, onCountChange }))
    expect(screen.queryByText('■ 예외 일정 01')).not.toBeInTheDocument()
  })
})
