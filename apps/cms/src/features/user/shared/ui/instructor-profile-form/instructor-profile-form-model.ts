import type { Dayjs } from 'dayjs'
import {
  BUSINESS_INCOME_OPTIONS as DOMAIN_BUSINESS_INCOME_OPTIONS,
} from '@jakorea/domain/instructor/business-income'
import {
  CAREER_LEVEL_OPTIONS as DOMAIN_CAREER_LEVEL_OPTIONS,
} from '@jakorea/domain/instructor/career-level'
import {
  CONSENT_RADIO_OPTIONS as DOMAIN_CONSENT_RADIO_OPTIONS,
  TERMS_CONSENT_DESCRIPTION as DOMAIN_TERMS_CONSENT_DESCRIPTION,
  type ConsentValue,
} from '@jakorea/domain/instructor/consent'
import {
  SCHOOL_TEACHER_EMPLOYMENT_STATUS_FORM_OPTIONS,
} from '@jakorea/domain/instructor/employment-status'
import { INSTRUCTOR_FREE_WRITE_ITEMS as DOMAIN_FREE_WRITE_ITEMS } from '@jakorea/domain/instructor/free-write'
import { GENDER_OPTIONS as DOMAIN_GENDER_OPTIONS } from '@jakorea/domain/instructor/gender'
import {
  INSTRUCTOR_MEMBER_TYPE_OPTIONS,
} from '@jakorea/domain/instructor/member-type'
import type { InstructorRegisterValidationInput } from '@jakorea/domain/instructor/validate-register'
import {
  EMPTY_EDUCATION_GRADUATE_ROW,
  EMPTY_EDUCATION_SCHOOL_ROW,
  type EducationDetailKey,
  type EducationGraduateRow,
  type EducationSchoolRow,
} from '@/features/user/shared/ui/instructor-register-education-section'
import type { SchoolTeacherEmploymentStatus } from '@/types/user'

export type { ConsentValue }

export const FORM_ITEM_STYLE = { marginBottom: 0, width: '100%' } as const

/** Ant Design Radio/Select용 — domain SSOT (`value`/`label`) */
export const GENDER_OPTIONS = DOMAIN_GENDER_OPTIONS.map(option => ({
  label: option.label,
  value: option.value,
}))

export const MEMBER_TYPE_OPTIONS = INSTRUCTOR_MEMBER_TYPE_OPTIONS.map(option => ({
  label: option.label,
  value: option.value,
}))

export const EMPLOYMENT_STATUS_OPTIONS = SCHOOL_TEACHER_EMPLOYMENT_STATUS_FORM_OPTIONS.map(
  option => ({
    label: option.label,
    value: option.value,
  }),
)

/**
 * CMS 자유 작성 문항 — 시안(14661:55226)·강사 상세 문항과 같은 띄어쓰기(「작성해 주세요」「공유해 주세요」).
 * domain 원문은 Platform 신청서와 공유하므로 CMS 표시 문구만 맞춘다.
 */
export const INSTRUCTOR_FREE_WRITE_ITEMS = DOMAIN_FREE_WRITE_ITEMS.map(item => ({
  ...item,
  label: item.label.replace(/작성해주세요/g, '작성해 주세요').replace(/공유해주세요/g, '공유해 주세요'),
}))

export const CONSENT_RADIO_OPTIONS = DOMAIN_CONSENT_RADIO_OPTIONS.map(option => ({
  label: option.label,
  value: option.value,
}))

export const TERMS_CONSENT_DESCRIPTION = DOMAIN_TERMS_CONSENT_DESCRIPTION

/** 시안(8288:257987) CMS 강사 신규 등록 — 약관 및 동의 안내(관리자가 서면 동의 확인 후 처리) */
export const INSTRUCTOR_REGISTER_CONSENT_DESCRIPTION =
  '당사자의 서면 동의를 확인한 후 동의 항목을 처리해 주세요.'

/** 시안(8288:257987) 약관 표 라벨 셀 180 */
export const TERMS_CONSENT_LABEL_WIDTH = 180 as const

/** 교사 회원 등록 전용 필수 동의 — 라벨은 회원 상세 「약관 및 동의」와 같다 */
export const TEACHER_INFO_CONSENT_FIELD = {
  key: 'consentTeacherInfo',
  label: '교사 및 기관 정보 동의',
} as const

/** CMS 신규 등록 동의서 라벨 — 시안 표기(domain 원문은 Platform과 공유) */
export const INSTRUCTOR_REGISTER_CONSENT_DOCUMENT_LABELS: Partial<Record<string, string>> = {
  consentPaymentStatement: '지급조서 사전동의서',
}

export const BUSINESS_INCOME_OPTIONS = DOMAIN_BUSINESS_INCOME_OPTIONS.map(option => ({
  label: option.label,
  value: option.value,
}))

export const CAREER_LEVEL_OPTIONS = DOMAIN_CAREER_LEVEL_OPTIONS.map(option => ({
  label: option.label,
  value: option.value,
}))

export type CareerRow = {
  companyName: string
  roleName: string
  /** 월 단위 `Dayjs` (`CmsDatePicker` `picker="month"`) */
  periodStart: Dayjs | null
  periodEnd: Dayjs | null
  currentlyEmployed: boolean
}

export type JaKoreaActivityRow = {
  periodStart: Dayjs | null
  periodEnd: Dayjs | null
  title: string
  note: string
}

export type LicenseOrAwardRow = {
  acquiredYear: Dayjs | null
  title: string
  issuer: string
  /** 상세 수정 — 기존 자격증 PATCH 시 `certifications[].id` */
  certificationId?: number
}

export type InstructorRegisterModalFormValues = {
  name: string
  /** 수정 폼에서 미등록·마스킹 성별은 undefined(선택 안 됨) — 남성으로 추정하지 않는다. */
  gender: 'male' | 'female' | undefined
  birthDate: string
  contact: string
  email: string
  memberType: 'general' | 'school_teacher' | undefined
  affiliationName: string
  affiliationNone: boolean
  schoolName: string
  /** CMS 학교 organizationId — 검색 결과가 CMS 학교일 때 */
  schoolOrganizationId?: number
  schoolProvider?: string
  schoolExternalCode?: string
  schoolEducationOfficeCode?: string
  schoolLevel?: string
  schoolRegionSido?: string
  schoolRegionSigungu?: string
  schoolZipcode?: string
  schoolAddress?: string
  employmentStatus: SchoolTeacherEmploymentStatus | ''
  instructorCareer: string
  /** 강사비 등급 — BE `profile.defaultFeeGrade` (CMS 등록 전용) */
  instructorFeeGrade: string
  /** JA 평가 등급 — BE `profile.defaultJaGrade` (CMS 등록 전용) */
  jaEvaluationGrade: string
  /** JA 평가 팝업 4항목. pre-register `jaEvaluation` */
  jaEvaluationInput?: import('@/shared/api/generated/members/schemas/instructorJaEvaluationInput').InstructorJaEvaluationInput
  isBusinessIncome: 'yes' | 'no' | undefined
  bankName: string
  accountNumber: string
  accountHolder: string
  homeAddress: string
  homeAddressDetail: string
  oneLineIntro: string
  consentTermsOfService: ConsentValue | undefined
  consentPersonal: ConsentValue | undefined
  /** 교사 및 기관 정보 동의 — 신규 등록의 교사 회원만 (필수) */
  consentTeacherInfo?: ConsentValue
  consentMarketing: ConsentValue | undefined
  consentPortrait: ConsentValue | undefined
  consentPaymentStatement: ConsentValue | undefined
  consentEducatorPledge: ConsentValue | undefined
  consentSexOffenseCheck: ConsentValue | undefined
  /** 행정정보 공동이용 사전 동의 */
  consentAdministrativeJoint: ConsentValue | undefined
  eduSchoolType: string
  eduStatus: string
  educationDetailKeys: EducationDetailKey[]
  highSchool: EducationSchoolRow
  college23Rows: EducationSchoolRow[]
  college4Rows: EducationSchoolRow[]
  graduateRows: EducationGraduateRow[]
  careerLevel: 'new' | 'experienced' | undefined
  careers: CareerRow[]
  jaKoreaRows: JaKoreaActivityRow[]
  licenseRows: LicenseOrAwardRow[]
  awardRows: LicenseOrAwardRow[]
  freeWrite1: string
  freeWrite2: string
  freeWrite3: string
  freeWrite4: string
}

/** @alias InstructorRegisterModalFormValues */
export type InstructorProfileFormValues = InstructorRegisterModalFormValues

export const EMPTY_CAREER: CareerRow = {
  companyName: '',
  roleName: '',
  periodStart: null,
  periodEnd: null,
  currentlyEmployed: false,
}

export const EMPTY_JA_KOREA_ROW: JaKoreaActivityRow = {
  periodStart: null,
  periodEnd: null,
  title: '',
  note: '',
}

export const EMPTY_LICENSE_OR_AWARD_ROW: LicenseOrAwardRow = {
  acquiredYear: null,
  title: '',
  issuer: '',
}

export const INITIAL_VALUES: InstructorProfileFormValues = {
  name: '',
  // 신규 등록은 미선택으로 시작 — 남성으로 추정하지 않는다(필수 검증은 도메인 validator).
  gender: undefined,
  birthDate: '',
  contact: '',
  email: '',
  // 신규 등록 라디오는 모두 미선택으로 시작한다(필수 검증은 도메인 validator).
  memberType: undefined,
  affiliationName: '',
  affiliationNone: false,
  schoolName: '',
  schoolOrganizationId: undefined,
  schoolProvider: '',
  schoolExternalCode: '',
  schoolEducationOfficeCode: '',
  schoolLevel: '',
  schoolRegionSido: '',
  schoolRegionSigungu: '',
  schoolZipcode: '',
  schoolAddress: '',
  employmentStatus: '',
  instructorCareer: '',
  instructorFeeGrade: '',
  jaEvaluationGrade: '',
  isBusinessIncome: undefined,
  bankName: '',
  accountNumber: '',
  accountHolder: '',
  homeAddress: '',
  homeAddressDetail: '',
  oneLineIntro: '',
  consentTermsOfService: undefined,
  consentPersonal: undefined,
  consentTeacherInfo: undefined,
  /** CMS — 마케팅 미동의 고정(비활성). Form 값도 disagree로 맞춰 미선택으로 잡히지 않게 함 */
  consentMarketing: 'disagree',
  consentPortrait: 'disagree',
  consentPaymentStatement: 'disagree',
  consentEducatorPledge: 'disagree',
  consentSexOffenseCheck: 'disagree',
  consentAdministrativeJoint: 'disagree',
  eduSchoolType: '',
  eduStatus: '',
  educationDetailKeys: [],
  highSchool: { ...EMPTY_EDUCATION_SCHOOL_ROW },
  college23Rows: [{ ...EMPTY_EDUCATION_SCHOOL_ROW }],
  college4Rows: [{ ...EMPTY_EDUCATION_SCHOOL_ROW }],
  graduateRows: [{ ...EMPTY_EDUCATION_GRADUATE_ROW }],
  careerLevel: undefined,
  careers: [{ ...EMPTY_CAREER }],
  jaKoreaRows: [{ ...EMPTY_JA_KOREA_ROW }],
  licenseRows: [{ ...EMPTY_LICENSE_OR_AWARD_ROW }],
  awardRows: [{ ...EMPTY_LICENSE_OR_AWARD_ROW }],
  freeWrite1: '',
  freeWrite2: '',
  freeWrite3: '',
  freeWrite4: '',
}

function formatOptionalDayjs(value: Dayjs | null | undefined, pattern: string): string | null {
  if (value == null || !value.isValid()) return null
  return value.format(pattern)
}

/** 제출·검증용 — 중첩 배열만 INITIAL_VALUES로 보강 (스칼라 기본값으로 필수 누락을 가리지 않음) */
export function mergeInstructorRegisterFormValues(
  raw: Partial<InstructorRegisterModalFormValues>
): InstructorRegisterModalFormValues {
  return {
    ...INITIAL_VALUES,
    ...raw,
    educationDetailKeys: raw.educationDetailKeys ?? INITIAL_VALUES.educationDetailKeys,
    highSchool: raw.highSchool ?? INITIAL_VALUES.highSchool,
    college23Rows: raw.college23Rows ?? INITIAL_VALUES.college23Rows,
    college4Rows: raw.college4Rows ?? INITIAL_VALUES.college4Rows,
    graduateRows: raw.graduateRows ?? INITIAL_VALUES.graduateRows,
    careers: raw.careers ?? INITIAL_VALUES.careers,
    jaKoreaRows: raw.jaKoreaRows ?? INITIAL_VALUES.jaKoreaRows,
    licenseRows: raw.licenseRows ?? INITIAL_VALUES.licenseRows,
    awardRows: raw.awardRows ?? INITIAL_VALUES.awardRows,
  }
}

function mapEducationSchoolRowToValidation(row: EducationSchoolRow) {
  return {
    admitYear: formatOptionalDayjs(row.admitYear, 'YYYY'),
    gradYear: formatOptionalDayjs(row.gradYear, 'YYYY'),
    schoolName: row.schoolName,
    major: row.major,
  }
}

/** CMS Dayjs 폼 값 → domain `InstructorRegisterValidationInput` */
export function mapInstructorRegisterFormValuesToValidationInput(
  values: InstructorRegisterModalFormValues
): InstructorRegisterValidationInput {
  return {
    name: values.name,
    // 미선택(undefined)은 도메인 검증이 필수값 누락으로 처리한다.
    gender: values.gender as InstructorRegisterValidationInput['gender'],
    birthDate: values.birthDate,
    contact: values.contact,
    email: values.email,
    // 미선택(undefined)은 도메인 검증이 필수값 누락으로 처리한다.
    memberType: values.memberType as InstructorRegisterValidationInput['memberType'],
    schoolName: values.schoolName,
    employmentStatus: values.employmentStatus,
    affiliationName: values.affiliationName,
    affiliationNone: values.affiliationNone,
    homeAddress: values.homeAddress,
    homeAddressDetail: values.homeAddressDetail,
    instructorCareer: values.instructorCareer,
    bankName: values.bankName,
    accountNumber: values.accountNumber,
    accountHolder: values.accountHolder,
    isBusinessIncome: values.isBusinessIncome as InstructorRegisterValidationInput['isBusinessIncome'],
    oneLineIntro: values.oneLineIntro,
    consentTermsOfService: values.consentTermsOfService as ConsentValue,
    consentPersonal: values.consentPersonal as ConsentValue,
    consentMarketing: values.consentMarketing as ConsentValue,
    consentPortrait: values.consentPortrait as ConsentValue,
    consentPaymentStatement: values.consentPaymentStatement as ConsentValue,
    consentEducatorPledge: values.consentEducatorPledge as ConsentValue,
    consentAdministrativeJoint: values.consentAdministrativeJoint as ConsentValue,
    consentSexOffenseCheck: values.consentSexOffenseCheck as ConsentValue,
    eduSchoolType: values.eduSchoolType,
    eduStatus: values.eduStatus,
    educationDetailKeys: values.educationDetailKeys ?? [],
    highSchool: mapEducationSchoolRowToValidation(values.highSchool ?? { ...EMPTY_EDUCATION_SCHOOL_ROW }),
    college23Rows: (values.college23Rows ?? []).map(mapEducationSchoolRowToValidation),
    college4Rows: (values.college4Rows ?? []).map(mapEducationSchoolRowToValidation),
    graduateRows: (values.graduateRows ?? []).map(row => ({
      ...mapEducationSchoolRowToValidation(row),
      degree: row.degree,
    })),
    careerLevel: values.careerLevel as InstructorRegisterValidationInput['careerLevel'],
    careers: (values.careers ?? []).map(row => ({
      companyName: row.companyName,
      roleName: row.roleName,
      periodStart: formatOptionalDayjs(row.periodStart, 'YYYY-MM'),
      periodEnd: formatOptionalDayjs(row.periodEnd, 'YYYY-MM'),
      currentlyEmployed: row.currentlyEmployed,
    })),
    freeWrite1: values.freeWrite1,
    freeWrite2: values.freeWrite2,
    freeWrite3: values.freeWrite3,
    freeWrite4: values.freeWrite4,
  }
}

