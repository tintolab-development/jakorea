import { describe, expect, it } from 'vitest'
import {
  buildUjatSatisfactionAllSchedulesSurvey,
  defaultSatisfactionAudienceForSurveyTab,
  getSatisfactionAudienceTabsForSurveyTab,
  groupUjatSatisfactionBindingsByAudience,
  resolveUjatSatisfactionBindingTargetRole,
  resolveUjatSatisfactionRunMode,
  resolveUjatVolunteerHalfLastScheduleEndAt,
  type UjatRegisteredSurvey,
} from './ujat-satisfaction-survey'

describe('UJAT satisfaction audience tabs', () => {
  it('survey-satisfaction은 교사·상반기 봉사자·하반기 봉사자 탭을 제공한다', () => {
    const tabs = getSatisfactionAudienceTabsForSurveyTab('survey-satisfaction')
    expect(tabs.map(tab => tab.key)).toEqual(['teacher', 'volunteer_h1', 'volunteer_h2'])
    expect(tabs.map(tab => tab.label)).toEqual(['교사', '상반기 봉사자', '하반기 봉사자'])
  })

  it('survey-volunteer-satisfaction은 상·하반기 봉사자 탭만 제공한다', () => {
    const tabs = getSatisfactionAudienceTabsForSurveyTab('survey-volunteer-satisfaction')
    expect(tabs.map(tab => tab.key)).toEqual(['volunteer_h1', 'volunteer_h2'])
    expect(defaultSatisfactionAudienceForSurveyTab('survey-volunteer-satisfaction')).toBe(
      'volunteer_h1'
    )
  })

  it('survey-school-satisfaction은 교사 탭만 제공한다', () => {
    const tabs = getSatisfactionAudienceTabsForSurveyTab('survey-school-satisfaction')
    expect(tabs.map(tab => tab.key)).toEqual(['teacher'])
  })

  it('survey-satisfaction은 등록 때 고른 만족도조사 쪽 탭만 제공한다', () => {
    expect(
      getSatisfactionAudienceTabsForSurveyTab('survey-satisfaction', {
        volunteer_satisfaction: true,
        school_satisfaction: true,
      }).map(tab => tab.key)
    ).toEqual(['teacher', 'volunteer_h1', 'volunteer_h2'])
    expect(
      getSatisfactionAudienceTabsForSurveyTab('survey-satisfaction', {
        volunteer_satisfaction: true,
        school_satisfaction: false,
      }).map(tab => tab.key)
    ).toEqual(['volunteer_h1', 'volunteer_h2'])
    expect(
      getSatisfactionAudienceTabsForSurveyTab('survey-satisfaction', {
        volunteer_satisfaction: false,
        school_satisfaction: true,
      }).map(tab => tab.key)
    ).toEqual(['teacher'])
    expect(
      defaultSatisfactionAudienceForSurveyTab('survey-satisfaction', {
        volunteer_satisfaction: true,
        school_satisfaction: false,
      })
    ).toBe('volunteer_h1')
  })

  it('SATISFACTION 바인딩 targetRole은 교사·상반기·하반기 봉사자를 구분한다', () => {
    expect(resolveUjatSatisfactionBindingTargetRole('teacher')).toBe('TEACHER')
    expect(resolveUjatSatisfactionBindingTargetRole('volunteer_h1')).toBe('VOLUNTEER_H1')
    expect(resolveUjatSatisfactionBindingTargetRole('volunteer_h2')).toBe('VOLUNTEER_H2')
  })
})

describe('UJAT satisfaction per-schedule bindings', () => {
  const survey = (
    id: string,
    overrides: Partial<UjatRegisteredSurvey> = {}
  ): UjatRegisteredSurvey => ({
    id,
    title: '만족도조사',
    templateId: 'survey-teacher',
    status: 'before_start',
    responseCount: 0,
    participantTotal: 0,
    bindingId: `b-${id}`,
    targetScope: 'SCHEDULE',
    targetScopeId: Number(id),
    ...overrides,
  })

  it('대상별로 일정 바인딩을 모두 묶고 다른 종류·알 수 없는 대상은 뺀다', () => {
    const grouped = groupUjatSatisfactionBindingsByAudience([
      { kind: 'satisfaction', satisfactionAudience: 'teacher', survey: survey('1') },
      { kind: 'satisfaction', satisfactionAudience: 'teacher', survey: survey('2') },
      { kind: 'satisfaction', satisfactionAudience: 'volunteer_h1', survey: survey('3') },
      { kind: 'poll', survey: survey('4') },
      { kind: 'satisfaction', satisfactionAudience: 'student', survey: survey('5') },
    ])
    expect(grouped.teacher?.map(item => item.id)).toEqual(['1', '2'])
    expect(grouped.volunteer_h1?.map(item => item.id)).toEqual(['3'])
    expect(grouped.volunteer_h2).toBeUndefined()
  })

  it('전체 일정 합산은 응답 수를 더하고 하나라도 진행 중이면 진행 중, 바인딩 id는 비운다', () => {
    const merged = buildUjatSatisfactionAllSchedulesSurvey([
      survey('1', { status: 'finished', responseCount: 3, participantTotal: 10 }),
      survey('2', { status: 'in_progress', responseCount: 2, participantTotal: 8 }),
    ])
    expect(merged?.status).toBe('in_progress')
    expect(merged?.responseCount).toBe(5)
    expect(merged?.participantTotal).toBe(18)
    expect(merged?.bindingId).toBeUndefined()
    expect(merged?.targetScopeId).toBeNull()
  })

  it('바인딩이 없으면 합산 설문도 없다', () => {
    expect(buildUjatSatisfactionAllSchedulesSurvey([])).toBeNull()
  })
})

describe('UJAT 만족도조사 진행 방식·봉사단 기준 일정', () => {
  it('교사는 교육이 끝날 때마다, 봉사단은 마지막 일정 뒤 1회 진행한다', () => {
    expect(resolveUjatSatisfactionRunMode('teacher')).toBe('PER_SCHEDULE')
    expect(resolveUjatSatisfactionRunMode('volunteer_h1')).toBe('ONCE_AT_END')
    expect(resolveUjatSatisfactionRunMode('volunteer_h2')).toBe('ONCE_AT_END')
  })

  const detail = {
    halfPlans: [
      {
        semesterType: 'FIRST_HALF',
        stages: [
          {
            stage: 'MAIN_EDUCATION',
            rows: [{ rowId: 'h1-main', dates: ['2027-03-12'], startDate: '2027-03-12', endDate: '2027-04-16' }],
          },
          {
            stage: 'POST_EDUCATION',
            rows: [
              {
                rowId: 'h1-closing',
                dates: ['2027-06-20'],
                startDate: '2027-06-20',
                startTime: '14:00',
                endTime: '17:00',
              },
            ],
          },
        ],
      },
      {
        semesterType: 'SECOND_HALF',
        stages: [
          {
            stage: 'POST_EDUCATION',
            rows: [{ rowId: 'h2-closing', dates: ['2027-12-10'], startDate: '2027-12-10' }],
          },
        ],
      },
    ],
  }

  it('반기마다 그 반기 마지막 일정(해단식) 종료 시각을 고른다', () => {
    const h1 = resolveUjatVolunteerHalfLastScheduleEndAt(detail, 'volunteer_h1')
    const h2 = resolveUjatVolunteerHalfLastScheduleEndAt(detail, 'volunteer_h2')
    expect(h1).not.toBeNull()
    expect(h1!.startsWith('2027-06-20')).toBe(true)
    expect(h2).not.toBeNull()
    expect(Date.parse(h2!)).toBeGreaterThan(Date.parse(h1!))
  })

  it('반기 계획이 없으면 null', () => {
    expect(resolveUjatVolunteerHalfLastScheduleEndAt({ halfPlans: [] }, 'volunteer_h1')).toBeNull()
    expect(resolveUjatVolunteerHalfLastScheduleEndAt(null, 'volunteer_h2')).toBeNull()
  })
})
