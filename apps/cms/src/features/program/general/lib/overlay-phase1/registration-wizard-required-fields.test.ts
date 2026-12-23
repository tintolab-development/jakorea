/** @vitest-environment node */
import { describe, expect, it } from 'vitest'
import type { GeneralProgramRegistrationRequiredFieldContext } from '@/features/program/general/lib/registration-required-fields'
import { createDefaultRegistrationWizardUiValues } from './registration-wizard-ui-values'
import {
  compareWizardRequiredFieldsWithOverlayInspector,
  hasRegistrationWizardCurriculumScheduleCountMismatch,
  listIncompleteRegistrationWizardRequiredFields,
  registrationWizardCommonInfoZodSchema,
} from './registration-wizard-required-fields'

const orgCtx: GeneralProgramRegistrationRequiredFieldContext = {
  participant: {
    individual: false,
    organization: true,
    teacherInstructor: false,
    volunteer: false,
  },
  programType: 'curriculum',
  sessionRoundType: 'single',
  educationFormScheduleDetail: 'common',
  participationScheduleDetail: 'common',
  ipsScheduleDetail: 'common',
  curriculumSessionCount: 1,
  curriculumChartSessionCount: 1,
  scheduleCurriculumDetailCount: 1,
  scheduleCurriculumGroupCount: 1,
  scheduleCurriculumPreEducation: false,
  educationScheduleMode: 'date',
  sponsorId: '',
  sponsorContactId: '',
  programTitleKo: '',
}

describe('registration-wizard-required-fields', () => {
  it('참여자 유형 전체 미선택은 필수 오류이고 명시적으로 선택하면 해소된다', () => {
    const values = createDefaultRegistrationWizardUiValues()
    const emptyParticipant = values.extras.participant
    expect(emptyParticipant).toEqual({
      individual: false,
      organization: false,
      teacherInstructor: false,
      volunteer: false,
    })
    expect(
      listIncompleteRegistrationWizardRequiredFields(values, {
        ...orgCtx,
        participant: emptyParticipant,
      })
    ).toContain('basicInfo.audience')
    for (const participant of [
      { ...emptyParticipant, individual: true },
      { ...emptyParticipant, organization: true },
      { ...emptyParticipant, teacherInstructor: true },
      { ...emptyParticipant, volunteer: true },
    ]) {
      const selected = createDefaultRegistrationWizardUiValues({ participant })
      expect(
        listIncompleteRegistrationWizardRequiredFields(selected, { ...orgCtx, participant })
      ).not.toContain('basicInfo.audience')
    }
  })

  it('빈 기본값은 공통정보 필수 키를 내고 Zod도 실패한다', () => {
    const values = createDefaultRegistrationWizardUiValues()
    const keys = listIncompleteRegistrationWizardRequiredFields(values, orgCtx)
    expect(keys).toEqual(
      expect.arrayContaining(['basicInfo.programTitleKo', 'basicInfo.programTitleEn'])
    )
    expect(registrationWizardCommonInfoZodSchema.safeParse(values).success).toBe(false)
  })

  it('교육 장소·Partner Involvement 미선택은 필수 오류이고 선택하면 해소된다 (시안: 기본 미선택)', () => {
    const values = createDefaultRegistrationWizardUiValues({ participant: orgCtx.participant })
    expect(listIncompleteRegistrationWizardRequiredFields(values, orgCtx)).toEqual(
      expect.arrayContaining(['basicInfo.educationVenueKind', 'basicInfo.partnerInvolvement'])
    )
    values.educationVenueKind = 'inside'
    values.partnerInvolvement = 'yes'
    const keys = listIncompleteRegistrationWizardRequiredFields(values, orgCtx)
    expect(keys).not.toContain('basicInfo.educationVenueKind')
    expect(keys).not.toContain('basicInfo.partnerInvolvement')
  })

  it('단일 회차 교육 형태·참여 방식 미선택은 필수 오류이고 선택하면 해소된다', () => {
    const participant = { ...orgCtx.participant, individual: true, organization: false }
    const values = createDefaultRegistrationWizardUiValues({ participant })
    const ctx = { ...orgCtx, participant }
    const keys = ['typeSettings.singleEducationForm', 'typeSettings.singleParticipation']
    expect(listIncompleteRegistrationWizardRequiredFields(values, ctx)).toEqual(
      expect.arrayContaining(keys)
    )
    // 기관은 참여 방식 칸이 없다
    expect(listIncompleteRegistrationWizardRequiredFields(values, orgCtx)).not.toContain(keys[1])
    values.singleEducationForm = 'offline'
    values.singleParticipation = 'team'
    const after = listIncompleteRegistrationWizardRequiredFields(values, ctx)
    for (const key of keys) expect(after).not.toContain(key)
  })

  it.each(['curriculum', 'schedule'] as const)(
    '%s 복수 회차 — 일정 공통·일정 별 상이·사전 교육 미선택을 기본값으로 채우지 않는다',
    programType => {
      const participant = { ...orgCtx.participant, individual: true, organization: false }
      const values = createDefaultRegistrationWizardUiValues({ participant })
      const base = { ...orgCtx, participant, programType, sessionRoundType: 'multi' as const }
      const common = compareWizardRequiredFieldsWithOverlayInspector(values, base)
      expect(common.rhf).toEqual(
        expect.arrayContaining([
          'typeSettings.multiCommonEducationForm',
          'typeSettings.multiCommonParticipation',
        ])
      )
      expect(new Set(common.overlay)).toEqual(new Set(common.rhf))

      const perCtx = {
        ...base,
        educationFormScheduleDetail: 'perSchedule' as const,
        participationScheduleDetail: 'perSchedule' as const,
        scheduleCurriculumPreEducation: true,
      }
      const prefix = programType === 'schedule' ? 'scheduleCurriculum' : 'curriculum'
      const keys = [
        `${prefix}.educationForm[0]`,
        `${prefix}.educationForm[1]`,
        `${prefix}.participation[1]`,
      ]
      const per = compareWizardRequiredFieldsWithOverlayInspector(values, perCtx)
      expect(per.rhf).toEqual(expect.arrayContaining(keys))
      expect(new Set(per.overlay)).toEqual(new Set(per.rhf))

      const forms = { 0: 'online', 1: 'offline' }
      values.curriculum.educationFormBySession = forms
      values.curriculum.participationBySession = { 1: 'individual' }
      values.schedule.educationFormByDetail = forms
      values.schedule.participationByDetail = { 1: 'individual' }
      const after = listIncompleteRegistrationWizardRequiredFields(values, perCtx)
      for (const key of keys) expect(after).not.toContain(key)
    }
  )

  it('빈 공고용 프로그램명은 기존값으로 채우지 않고 필수 오류로 남긴다', () => {
    const values = createDefaultRegistrationWizardUiValues({
      participant: orgCtx.participant,
    })
    values.publicProgramTitle = ''
    const keys = listIncompleteRegistrationWizardRequiredFields(values, orgCtx)
    expect(keys).toContain('basicInfo.publicProgramTitle')
  })

  it('숨겨진 일정형 값은 커리큘럼 검증을 오염시키지 않는다', () => {
    const values = createDefaultRegistrationWizardUiValues({
      programType: 'curriculum',
      participant: orgCtx.participant,
    })
    values.schedule.eventNameByDetail = {}
    const keys = listIncompleteRegistrationWizardRequiredFields(values, orgCtx)
    expect(keys.some(key => key.startsWith('scheduleCurriculum.'))).toBe(false)
  })

  it('커리큘럼 복수 날짜 줄 수와 회차 수가 다르면 mismatch', () => {
    const values = createDefaultRegistrationWizardUiValues()
    values.scheduleLines = ['2026-06-10 10:00', '2026-06-11 10:00']
    expect(
      hasRegistrationWizardCurriculumScheduleCountMismatch(values, {
        ...orgCtx,
        sessionRoundType: 'multi',
        curriculumSessionCount: 1,
        educationScheduleMode: 'date',
      })
    ).toBe(true)
  })

  it('테스트 비교용 overlay inspector와 빈 폼 키가 같다', () => {
    const values = createDefaultRegistrationWizardUiValues({
      participant: orgCtx.participant,
    })
    const compared = compareWizardRequiredFieldsWithOverlayInspector(values, {
      ...orgCtx,
      participant: orgCtx.participant,
    })
    expect(compared.rhf).toEqual(compared.overlay)
  })

  it('일정형 복수 — 여러 날+시각 진행 일정은 필수 키를 내지 않는다', () => {
    const values = createDefaultRegistrationWizardUiValues({
      programType: 'schedule',
      sessionRoundType: 'multi',
      participant: orgCtx.participant,
    })
    values.schedule.eventNameByDetail = { 1: '세부 01' }
    values.schedule.scheduleDateByDetailIso = {
      1: '2026.11.05(목) 11:00 ~ 2026.11.06(금) 18:00',
    }
    const keys = listIncompleteRegistrationWizardRequiredFields(values, {
      ...orgCtx,
      programType: 'schedule',
      sessionRoundType: 'multi',
      scheduleCurriculumDetailCount: 1,
    })
    expect(keys).not.toContain('scheduleCurriculum.scheduleDate[1]')
  })
})
