/**
 * 인재채용 관리 — Platform 인재 지원 폼 필드
 * status: pending 확인 대기 / confirmed 확인 완료
 */

export type RecruitApplicantStatus = 'pending' | 'confirmed'

export type RecruitJobInterest =
  | 'managementPlanning'
  | 'prDesign'
  | 'accounting'
  | 'hrAdmin'
  | 'educationOps'
  | 'other'

export type RecruitCareerType = 'newbie' | 'experienced'

export type RecruitEducationLevel =
  | 'highSchool'
  | 'college'
  | 'university'
  | 'master'
  | 'doctor'
  | 'other'

export type RecruitApplicant = {
  id: string
  status: RecruitApplicantStatus
  jobInterest: RecruitJobInterest
  /** 목록: 서버 마스킹. 상세: 저장 원문. FE 재마스킹 없음. */
  applicantName: string | null
  phone: string | null
  email: string | null
  careerType: RecruitCareerType
  appliedAt: string
  confirmedAt: string | null
  version: number
}

/** 상세 모달. 목록 item에 없는 주소·학력·경력·동의·첨부는 상세 GET으로만 채운다. */
export type RecruitApplicantDetail = RecruitApplicant & {
  addressRoad: string | null
  addressDetail: string | null
  educationLevel: RecruitEducationLevel | null
  /** 상세 GET 원문. 빈 값은 null. FE가 "" 로 만들지 않는다. */
  schoolName: string | null
  major: string | null
  educationInfo: string | null
  careerInfo: string | null
  privacyAgreed: boolean
  attachmentFileName: string | null
  attachmentAssetId?: number | null
  confirmedByName: string | null
}

export type RecruitApplicantListFilter = {
  status?: RecruitApplicantStatus
  /** 여러 개를 고르면 하나라도 맞는 신청이 나온다(#103). 비어 있으면 전체 */
  jobInterest?: RecruitJobInterest[]
  applicantName?: string
  phone?: string
  email?: string
  careerType?: RecruitCareerType
  appliedFrom?: string
  appliedTo?: string
  confirmedFrom?: string
  confirmedTo?: string
}

export type RecruitApplicantListResult = {
  items: RecruitApplicant[]
  totalCount: number
}
