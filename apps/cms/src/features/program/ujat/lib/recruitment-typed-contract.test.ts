import dayjs from 'dayjs'
import timezone from 'dayjs/plugin/timezone'
import utc from 'dayjs/plugin/utc'
import { describe, expect, it } from 'vitest'
import {
  dropBlankInterviewExceptions,
  interviewConfigFromLegacyOverlay,
  interviewConfigToLegacyOverlayRecord,
  mapUjatVolunteerTargetsToApi,
  overlayRecordToInterviewConfig,
  parseRecruitmentInterviewConfig,
  resolveUjatRecruitmentEditInterviewSeed,
  typedFieldsFromRecruitmentFormValues,
} from './recruitment-typed-contract'
import type { ProgramDetailEditFormValues } from '@/features/program/shared/model/program-detail-edit-schema'

dayjs.extend(utc)
dayjs.extend(timezone)

describe('mapUjatVolunteerTargetsToApi', () => {
  it('기타를 other로 바꾸지 않는다', () => {
    expect(mapUjatVolunteerTargetsToApi(['elementary', '기타', 'other'])).toEqual([
      'elementary',
      '기타',
    ])
  })
})

describe('typedFieldsFromRecruitmentFormValues', () => {
  it('institution kind는 resultAnnouncementDate를 finalPassAnnouncementAt으로 매핑한다', () => {
    const fields = typedFieldsFromRecruitmentFormValues(
      {
        resultAnnouncementDate: '2026-03-16',
        resultAnnouncementMethod: '홈페이지',
        participantRecruitmentAnnouncementPublished: 'published',
        participantRecruitmentNotesNotApplicable: 'applicable',
      } as ProgramDetailEditFormValues,
      'institution'
    )
    expect(fields.finalPassAnnouncementAt).toBe('2026-03-16')
    expect(fields.finalPassAnnouncementMethod).toBe('홈페이지')
    expect(fields.announcementPublished).toBe(true)
    expect(fields.remarksNotApplicable).toBe(false)
  })

  it('volunteer kind는 finalPassAnnouncementDate를 finalPassAnnouncementAt으로 매핑한다', () => {
    const fields = typedFieldsFromRecruitmentFormValues(
      {
        finalPassAnnouncementDate: '2026-03-23',
        documentPassAnnouncementDate: '2026-03-16',
        volunteerRecruitmentAnnouncementPublished: 'published',
        volunteerRecruitmentNotesNotApplicable: 'applicable',
        volunteerTargets: ['university'],
      } as ProgramDetailEditFormValues,
      'volunteer'
    )
    expect(fields.finalPassAnnouncementAt).toBe('2026-03-23')
    expect(fields.documentPassAnnouncementAt).toBe('2026-03-16')
  })

  it('빈 방법·상세는 null이 아니라 빈 문자열로 보내 해당 행만 비운다', () => {
    const institution = typedFieldsFromRecruitmentFormValues(
      {
        resultAnnouncementMethod: '   ',
        participantRecruitmentAnnouncementPublished: 'published',
        participantRecruitmentNotesNotApplicable: 'applicable',
      } as ProgramDetailEditFormValues,
      'institution'
    )
    const volunteer = typedFieldsFromRecruitmentFormValues(
      {
        documentPassAnnouncementMethod: '',
        interviewMethod: '',
        finalPassAnnouncementMethod: '',
        volunteerTargetDetail: '',
        volunteerRecruitmentAnnouncementPublished: 'published',
        volunteerRecruitmentNotesNotApplicable: 'applicable',
      } as ProgramDetailEditFormValues,
      'volunteer'
    )
    expect(institution.finalPassAnnouncementMethod).toBe('')
    expect(volunteer.documentPassAnnouncementMethod).toBe('')
    expect(volunteer.interviewMethod).toBe('')
    expect(volunteer.finalPassAnnouncementMethod).toBe('')
    expect(volunteer.volunteerTargetDetail).toBe('')
  })
})

describe('interviewConfig roundtrip', () => {
  it('KST wall-clock 슬롯 키를 변환해도 같은 키로 유지한다', () => {
    const start = dayjs.tz('2026-10-02 09:00', 'Asia/Seoul')
    const end = dayjs.tz('2026-10-02 09:30', 'Asia/Seoul')
    const slotKey = `${start.valueOf()}-${end.valueOf()}`
    const range = [start.toISOString(), end.toISOString()]
    const config = parseRecruitmentInterviewConfig({
      selectedSlotKeys: [slotKey],
      timeUnit: 30,
      interviewTimeRange: range,
      specificUnavailableDates: [],
      appliedUnavailableDates: [],
      exclusionState: { excludeSaturday: false, excludeSunday: true, excludeHoliday: false },
      exceptions: [
        {
          id: '1',
          exceptionDate: start.startOf('day').toISOString(),
          selectedSlotKeys: [slotKey],
        },
      ],
    })
    const ns = 'recruit.volunteer.h1.interview'
    const overlay = interviewConfigToLegacyOverlayRecord(config, ns)
    const restored = overlayRecordToInterviewConfig(overlay, ns)
    expect(restored.selectedSlotKeys).toEqual([slotKey])
    expect(restored.interviewTimeRange).toEqual(range)
    expect(restored.timeUnit).toBe(30)
    expect(restored.exclusionState?.excludeSunday).toBe(true)
    expect(restored.exceptions?.[0]?.selectedSlotKeys).toEqual([slotKey])
    const fromLegacy = interviewConfigFromLegacyOverlay(overlay, ns)
    expect(fromLegacy?.selectedSlotKeys).toEqual([slotKey])
  })

  it('명시적 빈 selectedSlotKeys와 빈 객체를 유지한다', () => {
    expect(parseRecruitmentInterviewConfig({ selectedSlotKeys: [] })?.selectedSlotKeys).toEqual([])
    expect(parseRecruitmentInterviewConfig({})).toEqual({ schemaVersion: 1 })
  })
})

describe('JA60 canonical interview edit seed', () => {
  const saved = { schemaVersion: 1 as const, selectedSlotKeys: ['111-222'] }
  const legacy = { schemaVersion: 1 as const, selectedSlotKeys: ['333-444'] }

  it('keeps an explicit RHF null rather than resurrecting saved or legacy slots', () => {
    expect(resolveUjatRecruitmentEditInterviewSeed(null, saved, legacy)).toBeNull()
  })

  it('keeps canonical row null and falls back only when both typed values are absent', () => {
    expect(resolveUjatRecruitmentEditInterviewSeed(undefined, null, legacy)).toBeNull()
    expect(resolveUjatRecruitmentEditInterviewSeed(undefined, undefined, legacy)).toBe(legacy)
  })

  it('keeps typed clear and edited selections instead of the saved config', () => {
    expect(resolveUjatRecruitmentEditInterviewSeed({ selectedSlotKeys: [] }, saved, legacy))
      .toEqual({ schemaVersion: 1, selectedSlotKeys: [] })
    expect(resolveUjatRecruitmentEditInterviewSeed({ selectedSlotKeys: ['555-666'] }, saved, legacy))
      .toEqual({ schemaVersion: 1, selectedSlotKeys: ['555-666'] })
  })
})

describe('저장된 면접 설정의 빈 예외 일정', () => {
  const blank = { id: '1', exceptionDate: '', selectedSlotKeys: [] }
  const dated = { id: '2', exceptionDate: '2026-12-10', selectedSlotKeys: [] }
  const slotted = { id: '3', exceptionDate: '', selectedSlotKeys: ['1-2'] }

  it('날짜도 슬롯도 없는 예외 일정만 버리고 하나라도 있는 예외 일정은 남긴다', () => {
    expect(
      dropBlankInterviewExceptions({ schemaVersion: 1, exceptions: [blank, dated, slotted] })
    ).toEqual({ schemaVersion: 1, exceptions: [dated, slotted] })
  })

  it('편집 seed를 만들 때 예전 초안의 빈 예외 일정을 버린다', () => {
    expect(
      resolveUjatRecruitmentEditInterviewSeed(
        { selectedSlotKeys: ['1-2'], exceptions: [blank, { ...blank, id: '9' }] },
        undefined,
        undefined
      )
    ).toEqual({ schemaVersion: 1, selectedSlotKeys: ['1-2'], exceptions: [] })
  })

  it('예외 일정이 없거나 설정이 비어 있으면 그대로 둔다', () => {
    const config = { schemaVersion: 1 as const, exceptions: [dated] }
    expect(dropBlankInterviewExceptions(config)).toBe(config)
    expect(dropBlankInterviewExceptions(null)).toBeNull()
    expect(dropBlankInterviewExceptions(undefined)).toBeUndefined()
  })
})
