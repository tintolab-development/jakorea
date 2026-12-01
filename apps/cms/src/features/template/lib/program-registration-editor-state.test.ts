import { describe, expect, it } from 'vitest'
import {
  applyProgramRegistrationEditorState,
  type ProgramRegistrationEditorState,
} from '@/features/template/lib/program-registration-editor-state'

const defaults: ProgramRegistrationEditorState = {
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
  trainedTeachersTeacherTrainingEnabled: false,
  educationScheduleMode: 'date',
  sponsorId: '',
  sponsorContactId: '',
  programTitleKo: '',
  activeParagraphId: null,
}

describe('applyProgramRegistrationEditorState', () => {
  it('신규 기본값이 미선택이어도 기존 임시저장의 선택값을 그대로 복원한다', () => {
    const empty = { ...defaults, participant: { ...defaults.participant, organization: false } }
    const saved = { ...defaults.participant, teacherInstructor: true }
    expect(applyProgramRegistrationEditorState({ participant: saved }, empty).participant).toEqual(saved)
    expect(applyProgramRegistrationEditorState({}, empty).participant).toEqual(empty.participant)
  })

  it('임시저장 시 모두 해제한 참여자 상태를 기관으로 강제하지 않는다', () => {
    const participant = {
      individual: false,
      organization: false,
      teacherInstructor: false,
      volunteer: false,
    }
    expect(applyProgramRegistrationEditorState({ participant }, defaults).participant).toEqual(participant)
  })

  it('string sponsorId를 복원한다', () => {
    const restored = applyProgramRegistrationEditorState(
      { sponsorId: 'sponsor-42', sponsorContactId: 'contact-1' },
      defaults
    )
    expect(restored.sponsorId).toBe('sponsor-42')
    expect(restored.sponsorContactId).toBe('contact-1')
  })

  it('number sponsorId를 string으로 복원한다', () => {
    const restored = applyProgramRegistrationEditorState(
      { sponsorId: 42, sponsorContactId: 7 },
      defaults
    )
    expect(restored.sponsorId).toBe('42')
    expect(restored.sponsorContactId).toBe('7')
  })
})
