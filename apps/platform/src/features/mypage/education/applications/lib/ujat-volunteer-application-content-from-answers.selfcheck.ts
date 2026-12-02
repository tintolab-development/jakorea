import assert from 'node:assert/strict'
import { UJAT_PROGRAM_APPLICATION_FORM_VOLUNTEER_IDS } from '@jakorea/form-schema/paragraph-ids/ujat-program-application-form-volunteer-draft'
import {
  buildUjatVolunteerApplicationProfileFromAnswers,
  interviewAvailabilityLabelsFromSlots,
} from './ujat-volunteer-application-content-from-answers.ts'

const overlay = buildUjatVolunteerApplicationProfileFromAnswers({
  'ujatVolunteerApplication.preferredRegion': '서울',
  'ujatVolunteerApplication.universityName': '한국대학교',
  'ujatVolunteerApplication.grade': '2',
  'ujatVolunteerApplication.major': '경영학',
  'ujatVolunteerApplication.hasExperience': 'yes',
  'ujatVolunteerApplication.applicationRoute': 'instagram',
})
assert.equal(overlay?.preferredRegion, '서울')
assert.equal(overlay?.universityName, '한국대학교')
assert.equal(overlay?.gradeLabel, '2학년')
assert.equal(overlay?.major, '경영학')
assert.equal(overlay?.educationExperienceLabel, '있음')
assert.equal(overlay?.applicationRouteLabel, '인스타그램')

const nested = buildUjatVolunteerApplicationProfileFromAnswers({
  [UJAT_PROGRAM_APPLICATION_FORM_VOLUNTEER_IDS.preferredRegion]:
    'ujat-program-application-volunteer-preferred-region-busan',
  [UJAT_PROGRAM_APPLICATION_FORM_VOLUNTEER_IDS.basicInfo]: {
    universityName: '부산대학교',
    grade: 'leave',
    major: '교육학',
    applicationRoute: 'other',
    applicationRouteOther: '학과 게시판',
  },
  [UJAT_PROGRAM_APPLICATION_FORM_VOLUNTEER_IDS.educationExperience]:
    'ujat-program-application-volunteer-education-experience-no',
})
assert.equal(nested?.preferredRegion, '부산')
assert.equal(nested?.universityName, '부산대학교')
assert.equal(nested?.gradeLabel, '휴학생')
assert.equal(nested?.major, '교육학')
assert.equal(nested?.educationExperienceLabel, '없음')
assert.equal(nested?.applicationRouteLabel, '학과 게시판')
assert.equal(nested?.previousTermLabel, '')
assert.equal(nested?.interviewScheduleLabel, '')

const codedRegion = buildUjatVolunteerApplicationProfileFromAnswers({
  'ujatVolunteerApplication.preferredRegion': 'DAEGU',
  'ujatVolunteerApplication.universityName': '대구대학교',
})
assert.equal(codedRegion?.preferredRegion, '대구')

const suffixRegion = buildUjatVolunteerApplicationProfileFromAnswers({
  preferredRegion: 'seoul',
  universityName: '서울대학교',
})
assert.equal(suffixRegion?.preferredRegion, '서울')

const graduate = buildUjatVolunteerApplicationProfileFromAnswers({
  [UJAT_PROGRAM_APPLICATION_FORM_VOLUNTEER_IDS.previousTerm]: {
    activityTerm: '8',
    activityYear: '2025',
  },
  [UJAT_PROGRAM_APPLICATION_FORM_VOLUNTEER_IDS.interviewSchedule]: {
    selectedSlotIds: ['interview-slot:1'],
    selectedLabels: ['2026년 4월 3일(금) 10:00 ~ 10:30'],
    summary: '2026년 4월 3일(금) 10:00 ~ 10:30',
  },
  'ujatVolunteerApplication.universityName': '수료대학교',
})
assert.equal(graduate?.previousTermLabel, '8기, 2025년도')
assert.equal(graduate?.interviewScheduleLabel, '2026년 4월 3일(금) 10:00 ~ 10:30')

// QA UJAT_봉사자 12: 면접 선택지 내부 키(interview-option:…)는 날짜·시각 문구로 바꾸고 키 그대로 노출하지 않는다
const optionKeys = buildUjatVolunteerApplicationProfileFromAnswers({
  [UJAT_PROGRAM_APPLICATION_FORM_VOLUNTEER_IDS.interviewSchedule]: [
    'interview-option:2026-11-16T04:00-04:30',
    'interview-option:broken',
  ],
  'ujatVolunteerApplication.universityName': '키대학교',
})
assert.equal(optionKeys?.interviewScheduleLabel, '2026년 11월 16일(월) 04:00 ~ 04:30')
const optionSummary = buildUjatVolunteerApplicationProfileFromAnswers({
  [UJAT_PROGRAM_APPLICATION_FORM_VOLUNTEER_IDS.interviewSchedule]: {
    summary: 'interview-option:2026-11-16T04:00-04:30 | interview-slot:9',
  },
  'ujatVolunteerApplication.universityName': '요약대학교',
})
assert.equal(optionSummary?.interviewScheduleLabel, '2026년 11월 16일(월) 04:00 ~ 04:30')

assert.equal(buildUjatVolunteerApplicationProfileFromAnswers({}), undefined)

// 면접 진행 가능 일정: 저장값은 interview-slot:{id}라 BE interviewAvailabilitySlots[].label을 정본으로 쓴다.
const slotAnswers = {
  [UJAT_PROGRAM_APPLICATION_FORM_VOLUNTEER_IDS.interviewSchedule]: [
    'interview-slot:1700032',
    'interview-slot:1700033',
  ],
  'ujatVolunteerApplication.universityName': '슬롯대학교',
}
const withSlots = buildUjatVolunteerApplicationProfileFromAnswers(slotAnswers, {
  interviewAvailabilitySlots: [
    { interviewSlotId: 1700032, startAt: '2026-12-02T08:00:00Z', endAt: '2026-12-02T08:30:00Z', label: '2026년 12월 2일(수) 17:00 ~ 17:30' },
    { interviewSlotId: 1700033, startAt: '2026-12-02T08:30:00Z', endAt: '2026-12-02T09:00:00Z', label: '2026년 12월 2일(수) 17:30 ~ 18:00' },
  ],
})
assert.equal(
  withSlots?.interviewScheduleLabel,
  '2026년 12월 2일(수) 17:00 ~ 17:30\n2026년 12월 2일(수) 17:30 ~ 18:00',
)
// BE 배포 전(필드 없음)·빈 배열: 오류 없이 기존 answers 해석(슬롯 키는 숨김)으로 둔다.
assert.equal(buildUjatVolunteerApplicationProfileFromAnswers(slotAnswers)?.interviewScheduleLabel, '')
assert.equal(
  buildUjatVolunteerApplicationProfileFromAnswers(slotAnswers, { interviewAvailabilitySlots: [] })
    ?.interviewScheduleLabel,
  '',
)
assert.equal(
  buildUjatVolunteerApplicationProfileFromAnswers(slotAnswers, { interviewAvailabilitySlots: null })
    ?.interviewScheduleLabel,
  '',
)
// 배정된 면접 시각과 같은 슬롯 문구를 강조 대상으로 고른다(Instant 비교).
const withAssigned = buildUjatVolunteerApplicationProfileFromAnswers(slotAnswers, {
  interviewAvailabilitySlots: [
    { startAt: '2026-12-02T08:00:00Z', label: '2026년 12월 2일(수) 17:00 ~ 17:30' },
    { startAt: '2026-12-02T08:30:00Z', label: '2026년 12월 2일(수) 17:30 ~ 18:00' },
  ],
  assignedInterviewStartAt: '2026-12-02T17:30:00+09:00',
})
assert.equal(withAssigned?.interviewAssignedLabel, '2026년 12월 2일(수) 17:30 ~ 18:00')
assert.equal(withSlots?.interviewAssignedLabel, '')

// 시안 「지원 형태」
const typed = buildUjatVolunteerApplicationProfileFromAnswers({
  [UJAT_PROGRAM_APPLICATION_FORM_VOLUNTEER_IDS.basicInfo]: {
    universityName: '한국대학교',
    applicationType: 'ujat-graduate',
  },
})
assert.equal(typed?.applicationTypeLabel, 'UJAT 수료자 봉사자')

assert.deepEqual(interviewAvailabilityLabelsFromSlots(undefined), [])
assert.deepEqual(interviewAvailabilityLabelsFromSlots([{ label: ' ' }, { label: 'A' }, { label: 'A' }, null]), ['A'])

console.log('ujat-volunteer-application-content-from-answers.selfcheck: ok')
