import type { ProgramRegistrationIpsCategory } from '@/features/template/ui/form-set/registration-form/general/paragraphs/program-registration-ips-options'
import type { SponsorManagementRow } from '@/features/sponsor/model/sponsor-management.types'
import {
  createUjatSurveyItemsDefault,
  type UjatSurveyRowId,
} from '@/features/program/ujat/lib/registration-survey-items'

export type { UjatSurveyRowId }
export { createUjatSurveyItemsDefault }

export const UJAT_REGISTRATION_TEMPLATE_ID = 'registration-ujat' as const

/**
 * 대표 프로그램명 기본값 — 신규 등록 처음 값이자 입력 예시(placeholder), 상세 빈 값 표시용 대체값.
 * 2026-12-03 시안(5767:194428)대로 신규 등록에 기본값을 채우기로 바꿨다(이전: QA-0389-8556 placeholder 전용).
 */
export const UJAT_BASIC_INFO_REP_KO_DEFAULT = '대학생경제교육봉사단'
export const UJAT_BASIC_INFO_REP_EN_DEFAULT = 'University Students JA Team'
export const UJAT_BASIC_INFO_PROGRAM_MANAGEMENT_DEFAULT =
  'JA Korea 초등 경제교육 대상 학교 및 대학생경제교육봉사단 모집'

export const UJAT_DETAILED_PROGRAM_UJAT_VALUE = '__ujat_volunteer_core__' as const
export const UJAT_DETAILED_PROGRAM_UJAT_LABEL = '대학생경제교육봉사단'

/** 목록 필터 전용. 등록·수정 폼 옵션에 넣지 않는다. */
export const UJAT_SPONSOR_ALL_VALUE = '__all__' as const
export const UJAT_SPONSOR_FILTER_ALL_OPTION = {
  value: UJAT_SPONSOR_ALL_VALUE,
  label: '전체',
} as const

export const UJAT_DEFAULT_SPONSOR_ID = ''

/** 시안 기본값 — 신규 등록 처음 값 (사업 분야 경제금융, IPS 유형 Prepare, 후원사 제이에이코리아) */
export const UJAT_BASIC_INFO_BUSINESS_AREA_DEFAULT = 'economy_finance'
export const UJAT_BASIC_INFO_IPS_CATEGORY_DEFAULT: ProgramRegistrationIpsCategory = 'prepare'
export const UJAT_DEFAULT_SPONSOR_NAME = '제이에이코리아'

/** 후원사 목록에서 시안 기본 후원사(제이에이코리아) id를 찾는다. 없으면 빈 값(미선택). */
export function findUjatDefaultSponsorId(
  sponsors: readonly { value: string; label: string }[]
): string {
  return sponsors.find(s => s.label.trim() === UJAT_DEFAULT_SPONSOR_NAME)?.value ?? ''
}

export function resolveUjatDefaultSponsorId(_sponsors: readonly SponsorManagementRow[] = []): string {
  return ''
}

export const UJAT_SURVEY_ITEMS_DEFAULT = createUjatSurveyItemsDefault()

export type UjatRegistrationBasicInfoOverlayDefaults = {
  repKo: string
  repEn: string
  programManagementName: string
  detailedProgramId: string
  operationRangeSeal: { start: string; end: string } | null
  participantIndividual: boolean
  participantOrganization: boolean
  participantTeacher: boolean
  participantVolunteer: boolean
  businessField: string
  sponsorId: string
  sponsorContactId: string
  sponsorManagerName: string
  ipOwned: string
  courseDeliveredBy: string
  ipsCategory: ProgramRegistrationIpsCategory | ''
  surveyItems: Record<UjatSurveyRowId, boolean>
  educationCourse: string
  partnerInvolvement: 'yes' | 'no' | ''
}

export function createUjatRegistrationBasicInfoOverlayDefaults(
  sponsors: readonly SponsorManagementRow[] = []
): UjatRegistrationBasicInfoOverlayDefaults {
  return {
    repKo: UJAT_BASIC_INFO_REP_KO_DEFAULT,
    repEn: UJAT_BASIC_INFO_REP_EN_DEFAULT,
    programManagementName: UJAT_BASIC_INFO_PROGRAM_MANAGEMENT_DEFAULT,
    detailedProgramId: '',
    operationRangeSeal: null,
    participantIndividual: false,
    participantOrganization: true,
    participantTeacher: false,
    participantVolunteer: true,
    businessField: '',
    sponsorId: resolveUjatDefaultSponsorId(sponsors),
    sponsorContactId: '',
    sponsorManagerName: '',
    ipOwned: '',
    courseDeliveredBy: '',
    ipsCategory: '',
    surveyItems: createUjatSurveyItemsDefault(),
    educationCourse: '',
    partnerInvolvement: '',
  }
}
