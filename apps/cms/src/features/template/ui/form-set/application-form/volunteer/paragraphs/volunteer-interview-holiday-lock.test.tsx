// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import '@testing-library/jest-dom/vitest'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fetchKoreanPublicHolidays } from '@/features/program/ujat/api/korean-public-holidays'
import { ujatVolunteerRecruitInterviewNamespace } from '@/features/program/ujat/lib/ujat-recruit-volunteer-half-overlay'
import { resetGeneralRecruitOverlayStoreForTests } from '@/features/template/ui/form-set/recruit-form/shared/general-recruit-overlay-sync'
import { VolunteerInterviewAvailableScheduleParagraph } from './volunteer-interview-available-schedule-paragraph'

// 동기 집합에는 교육 기간 공휴일(5월 5일)만 있는 상태
vi.mock('@/features/program/ujat/api/korean-public-holidays', () => ({
  fetchKoreanPublicHolidays: vi.fn(),
  useKoreanPublicHolidayDateKeys: () => new Set<string>(),
  getKoreanPublicHolidayDateKeysSync: () => new Set(['2027-05-05']),
  setKoreanPublicHolidayDateKeysSync: () => {},
}))
vi.mock('@/entities/user/api/auth-service', async importOriginal => ({
  ...(await importOriginal<object>()),
  hasRemoteAdminSession: () => true,
}))
vi.mock('@/shared/lib/api-remote-env', async importOriginal => ({
  ...(await importOriginal<object>()),
  isRemoteApiConfigured: () => true,
}))

function renderWithAppliedDate(date: string) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <VolunteerInterviewAvailableScheduleParagraph
        isTemplateAuthoringMode
        overlayStore="recruit"
        overlayNamespace={ujatVolunteerRecruitInterviewNamespace('h1')}
        protectedInterviewSlots={[{ date, startTime: '10:00', endTime: '10:30' }]}
      />
    </QueryClientProvider>
  )
  // 새 양식은 기본으로 켜져 있고, 잠금은 꺼진 상태에서 새로 켜는 것만 막는다
  fireEvent.click(holidayCheckbox())
  expect(holidayCheckbox()).not.toBeChecked()
}

const holidayCheckbox = () => screen.getByRole('checkbox', { name: '공휴일 제외' })

describe('신청된 면접 날짜가 공휴일일 때 「공휴일 제외」 잠금', () => {
  beforeEach(() => {
    vi.mocked(fetchKoreanPublicHolidays).mockReset()
    vi.mocked(fetchKoreanPublicHolidays).mockResolvedValue(['2027-02-08', '2027-05-05'])
  })
  afterEach(() => {
    cleanup()
    resetGeneralRecruitOverlayStoreForTests()
  })

  it('교육 기간 밖(면접 기간) 공휴일이어도 새로 켤 수 없다', async () => {
    renderWithAppliedDate('2027-02-08')
    await waitFor(() => expect(holidayCheckbox()).toBeDisabled())
    expect(fetchKoreanPublicHolidays).toHaveBeenCalledWith({ year: 2027 })
  })

  it('신청된 날짜가 공휴일이 아니면 켤 수 있다', async () => {
    renderWithAppliedDate('2027-02-10')
    await waitFor(() => expect(fetchKoreanPublicHolidays).toHaveBeenCalled())
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 20))
    })
    expect(holidayCheckbox()).toBeEnabled()
  })
})
