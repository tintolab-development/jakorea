/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useForm } from 'react-hook-form'
import { afterEach, describe, expect, it } from 'vitest'
import type { Program } from '@/types/domain'
import type { ProgramDetailEditFormValues } from '@/features/program/shared/model/program-detail-edit-schema'
import { programToDetailEditValues } from '@/features/program/shared/model/program-detail-edit-schema'
import { hydrateRecruitmentWindowsOntoProgram } from '@/features/program/shared/lib/hydrate-recruitment-windows'
import { GeneralProgramParticipantRecruitmentInfoView } from './participant-recruitment-info-view'
import { GeneralProgramInstructorRecruitmentInfoView } from './instructor-recruitment-info-view'
import { GeneralProgramVolunteerRecruitmentInfoView } from './volunteer-recruitment-info-view'

const program = {
  id: 'program-1',
  title: '모집 상한 수정',
  category: 'school',
  type: 'offline',
  format: 'workshop',
  status: 'active',
  startDate: '2026-01-01',
  endDate: '2026-12-31',
  createdAt: '2026-01-01',
  updatedAt: '2026-01-01',
  sponsorId: 'sponsor-1',
  managerName: '담당자',
  description: '설명',
  generalProgramAudience: 'organization',
  generalParticipantTypes: ['school_institution'],
  generalCommonInfo: {
    participantRecruitmentInfo: {
      maxAssignableInstructors: 3,
      maxClassCount: 2,
      maxScheduleCount: 2,
      maxSessionsPerDay: 5,
    },
  },
} as Program

function Harness({
  formRef,
  source = program,
  View = GeneralProgramParticipantRecruitmentInfoView,
  legacyInfoOnly = false,
}: {
  source?: Program
  legacyInfoOnly?: boolean
  View?: typeof GeneralProgramParticipantRecruitmentInfoView
  formRef: { current: ReturnType<typeof useForm<ProgramDetailEditFormValues>> | null }
}) {
  const form = useForm<ProgramDetailEditFormValues>({
    defaultValues: programToDetailEditValues(source),
  })
  formRef.current = form
  return (
    <View program={source} form={form} isEdit legacyInfoOnly={legacyInfoOnly} />
  )
}

describe('GeneralProgramParticipantRecruitmentInfoView', () => {
  afterEach(() => {
    cleanup()
  })

  it('신청 가능 최대 학급 수를 비워도 이전 숫자로 되돌리지 않는다', () => {
    const formRef: {
      current: ReturnType<typeof useForm<ProgramDetailEditFormValues>> | null
    } = { current: null }

    render(<Harness formRef={formRef} />)

    const field = screen
      .getByText('신청 가능 최대 학급 수', { selector: '.detail-info-form__field-label-text' })
      .closest('.detail-info-form__field')
    if (!field) throw new Error('신청 가능 최대 학급 수 필드를 찾지 못했습니다')
    const input = field.querySelector('input')
    if (!input) throw new Error('학급 수 인풋을 찾지 못했습니다')

    expect(formRef.current?.getValues().participantRecruitmentMaxClassCount).toBe(2)
    fireEvent.change(input, { target: { value: '' } })
    expect(formRef.current?.getValues().participantRecruitmentMaxClassCount).toBeNull()
    expect(input.value).toBe('')
  })

  it.each([
    ['PARTICIPANT', '참여자', GeneralProgramParticipantRecruitmentInfoView],
    ['INSTRUCTOR', '강사', GeneralProgramInstructorRecruitmentInfoView],
    ['VOLUNTEER', '봉사자', GeneralProgramVolunteerRecruitmentInfoView],
  ] as const)('%s keeps protected operation dates read-only after start', (type, label, View) => {
    const source = {
      ...program,
      backendProgramType: 'GENERAL_ORGANIZATION',
      endDate: '2099-12-31',
      programRecruitments: [
        {
          id: 11,
          recruitmentType: type,
          startAt: '2000-01-01T00:00:00Z',
          endAt: '2099-01-01T14:59:59Z',
        },
      ],
    } as Program
    const formRef = { current: null }
    render(<Harness formRef={formRef} source={source} View={View} />)

    const field = (name: string) => {
      const result = screen
        .getByText(name, { selector: '.detail-info-form__field-label-text' })
        .closest('.detail-info-form__field')
      if (!result) throw new Error('Missing field: ' + name)
      return result
    }
    const pickerSelector = '.paragraph-date-picker__trigger[role="button"]'
    expect(field('프로그램 운영 기간').querySelector(pickerSelector)).toBeNull()
    const period = field(label + ' 모집 기간')
    const triggers = period.querySelectorAll(pickerSelector)
    expect(triggers).toHaveLength(1)
    expect(triggers[0]?.getAttribute('aria-disabled')).toBe('false')
    expect(period.querySelector('.paragraph-date-picker__trigger--dual-shell')).toBeNull()
    expect(field('문의처').querySelector('input')).not.toBeNull()
  })

  it.each([
    ['COMPANY_SCHOOL', 'PARTICIPANT', '참여자', GeneralProgramParticipantRecruitmentInfoView],
    ['ONE_COMPANY_ONE_SCHOOL', 'INSTRUCTOR', '강사', GeneralProgramInstructorRecruitmentInfoView],
    ['TRAINED_TEACHER', 'PARTICIPANT', '참여자', GeneralProgramParticipantRecruitmentInfoView],
  ] as const)('JA-45 legacy scoped view keeps one recruitment period field like general for %s %s', (backendProgramType, recruitmentType, label, View) => {
    const source = {
      ...program,
      backendProgramType,
      programRecruitments: [{ id: 11, recruitmentType, startAt: '2000-01-01T00:00:00Z', endAt: '2099-01-01T14:59:59Z', contentRevision: 1 }],
    } as Program
    const formRef = { current: null }
    render(<Harness formRef={formRef} source={source} View={View} legacyInfoOnly />)
    const field = (name: string) => {
      const node = screen.getByText(name, { selector: '.detail-info-form__field-label-text' }).closest('.detail-info-form__field')
      if (!node) throw new Error('Missing field: ' + name)
      return node
    }
    const pickerSelector = '.paragraph-date-picker__trigger[role="button"]'
    expect(field('프로그램 운영 기간').querySelector(pickerSelector)).toBeNull()
    // 모집 기간은 일반 프로그램과 같은 기간 칸 하나(시작일은 팝오버에서만 잠금)
    expect(field(label + ' 모집 기간').querySelectorAll(pickerSelector)).toHaveLength(1)
    expect(field('문의처').querySelector('input')).not.toBeNull()
    expect(field('비고').querySelector('input')).not.toBeNull()
  })

  describe('개인 프로그램 「참여자 면접 유무」', () => {
    const individualProgram = (interviewEnabled?: boolean) =>
      ({
        ...program,
        category: 'individual',
        generalProgramAudience: 'individual',
        generalParticipantTypes: ['individual'],
        ...(interviewEnabled === undefined
          ? {}
          : { generalParticipantInterviewEnabled: interviewEnabled }),
      }) as Program

    const viewOf = (p: Program) => {
      const { container, unmount } = render(
        <GeneralProgramParticipantRecruitmentInfoView program={p} isEdit={false} />
      )
      const label = screen.getByText('참여자 면접 유무', {
        selector: '.detail-info-form__field-label-text',
      })
      const text = label.closest('.detail-info-form__field')?.textContent ?? ''
      unmount()
      void container
      return text
    }

    it.each([
      [true, '면접 있음'],
      [false, '면접 없음'],
      [undefined, '-'],
    ] as const)('%s → %s', (value, expected) => {
      expect(viewOf(individualProgram(value))).toBe(`참여자 면접 유무${expected}`)
    })

    it('기관 프로그램에는 행이 없다', () => {
      render(<GeneralProgramParticipantRecruitmentInfoView program={program} isEdit={false} />)
      expect(screen.queryByText('참여자 면접 유무')).toBeNull()
    })

    it('면접 있음이면 2차 면접 기간이 보인다', () => {
      const { unmount } = render(
        <GeneralProgramParticipantRecruitmentInfoView
          program={individualProgram(true)}
          isEdit={false}
        />
      )
      expect(screen.getByText('2차 면접 기간')).toBeTruthy()
      expect(screen.getByText('1차 서류 합격자 발표')).toBeTruthy()
      unmount()
    })

    it('행 면접 기간과 overlay 방식이 2차 면접 기간에 보인다', () => {
      const p = {
        ...individualProgram(true),
        backendProgramType: 'GENERAL_INDIVIDUAL',
        interviewMethod: '온라인',
        programRecruitments: [
          {
            id: 1,
            recruitmentType: 'PARTICIPANT',
            applicationType: 'INDIVIDUAL',
            interviewEnabled: true,
            interviewStartAt: '2026-11-05T15:00:00Z',
            interviewEndAt: '2026-11-07T14:59:59.999Z',
          },
        ],
      } as Program
      const { unmount } = render(
        <GeneralProgramParticipantRecruitmentInfoView
          program={hydrateRecruitmentWindowsOntoProgram(p)}
          isEdit={false}
        />
      )
      const field = screen
        .getByText('2차 면접 기간', { selector: '.detail-info-form__field-label-text' })
        .closest('.detail-info-form__field')
      const text = field?.textContent ?? ''
      expect(text).toContain('2026.11.06')
      expect(text).toContain('2026.11.07')
      expect(text).toContain('온라인')
      expect(text).not.toBe('2차 면접 기간-')
      unmount()
    })

    it('종료가 null인 옛 행은 시작일 하루와 방식을 보여 준다', () => {
      const p = {
        ...individualProgram(true),
        backendProgramType: 'GENERAL_INDIVIDUAL',
        interviewMethod: '온라인',
        programRecruitments: [
          {
            id: 1,
            recruitmentType: 'PARTICIPANT',
            applicationType: 'INDIVIDUAL',
            interviewEnabled: true,
            interviewStartAt: '2026-11-10T15:00:00Z',
            interviewEndAt: null,
          },
        ],
      } as Program
      const { unmount } = render(
        <GeneralProgramParticipantRecruitmentInfoView
          program={hydrateRecruitmentWindowsOntoProgram(p)}
          isEdit={false}
        />
      )
      const field = screen
        .getByText('2차 면접 기간', { selector: '.detail-info-form__field-label-text' })
        .closest('.detail-info-form__field')
      const text = field?.textContent ?? ''
      expect(text).toContain('2026.11.11')
      expect(text).toContain('온라인')
      expect(text).not.toBe('2차 면접 기간-')
      unmount()
    })

    it('면접 없음이면 2차 면접 기간이 없다', () => {
      const { unmount } = render(
        <GeneralProgramParticipantRecruitmentInfoView
          program={individualProgram(false)}
          isEdit={false}
        />
      )
      expect(screen.queryByText('2차 면접 기간')).toBeNull()
      expect(screen.queryByText('1차 서류 합격자 발표')).toBeNull()
      unmount()
    })
  })
})
