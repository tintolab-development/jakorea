// @vitest-environment jsdom

/** 라디오가 미선택으로 열리는 팝업 — 고르기 전에는 확인할 수 없고, 고른 값만 넘긴다 */
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { UjatEducationRegionRegisterModal } from '@/features/program/ujat/ui/education-regions/register-modal'
import { ActivityWithdrawScheduleModal } from './activity-withdraw-schedule-modal'
import { RegistrationDraftNoticeModal } from './registration/draft-notice-modal'

vi.setConfig({ testTimeout: 30_000 })

beforeAll(() => {
  if (!window.matchMedia) {
    Object.defineProperty(window, 'matchMedia', {
      value: () => ({
        matches: false,
        addListener: () => {},
        removeListener: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
        dispatchEvent: () => false,
      }),
    })
  }
})
afterEach(() => cleanup())

const button = (name: string) => screen.getByRole('button', { name }) as HTMLButtonElement
const noneChecked = () =>
  screen.getAllByRole('radio').every(radio => !(radio as HTMLInputElement).checked)

// 드롭다운은 antd 렌더 대신 첫 옵션을 고르는 버튼으로 바꾼다
vi.mock('@/shared/ui/cms-select', () => ({
  CmsSelect: ({
    label,
    options,
    onChange,
  }: {
    label: string
    options: { value: string }[]
    onChange: (value: string) => void
  }) => (
    <button type="button" onClick={() => onChange(options[0]!.value)}>
      {label}
    </button>
  ),
}))

describe('미선택으로 여는 팝업', () => {
  it('활동 포기 — 귀책 사유', () => {
    const onConfirm = vi.fn()
    render(
      <ActivityWithdrawScheduleModal
        open
        scheduleOptions={[{ value: '1', label: '1회차' }]}
        onCancel={() => {}}
        onConfirm={onConfirm}
      />
    )
    fireEvent.click(button('교육 일정'))
    expect(noneChecked()).toBe(true)
    expect(button('활동 포기').disabled).toBe(true)
    fireEvent.click(screen.getByRole('radio', { name: '관리자 귀책' }))
    fireEvent.click(button('활동 포기'))
    expect(onConfirm).toHaveBeenCalledWith(expect.objectContaining({ faultParty: 'ADMIN' }))
  })

  it('임시 저장 이력 안내', () => {
    const onConfirm = vi.fn()
    render(
      <RegistrationDraftNoticeModal
        open
        draftTitle="초안"
        onCancel={() => {}}
        onConfirm={onConfirm}
      />
    )
    expect(noneChecked()).toBe(true)
    expect(button('프로그램 등록').disabled).toBe(true)
    fireEvent.click(screen.getByRole('radio', { name: '이어서 작성' }))
    fireEvent.click(button('이어서 작성'))
    expect(onConfirm).toHaveBeenCalledWith('continue')
  })

  it('UJAT 교육 지역 등록 — 사용 여부', () => {
    const onSubmit = vi.fn()
    render(<UjatEducationRegionRegisterModal open onCancel={() => {}} onSubmit={onSubmit} />)
    fireEvent.change(screen.getByRole('textbox'), { target: { value: '서울' } })
    expect(noneChecked()).toBe(true)
    expect(button('등록').disabled).toBe(true)
    fireEvent.click(screen.getByRole('radio', { name: '미사용' }))
    fireEvent.click(button('등록'))
    expect(onSubmit).toHaveBeenCalledWith({ active: false, name: '서울' })
  })
})
