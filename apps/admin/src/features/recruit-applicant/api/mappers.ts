/**
 * 인재채용 — OpenAPI ↔ 도메인 매핑
 */

import type {
  RecruitApplicant,
  RecruitApplicantDetail,
  RecruitApplicantListFilter,
  RecruitApplicantStatus,
  RecruitCareerType,
  RecruitEducationLevel,
  RecruitJobInterest,
} from '@/entities/recruit-applicant/model/types'
import type { CareerTalentApplicationDetailResponse } from '@/shared/api/generated/careers/schemas/careerTalentApplicationDetailResponse'
import type { CareerTalentApplicationDetailResponseEducationLevel } from '@/shared/api/generated/careers/schemas/careerTalentApplicationDetailResponseEducationLevel'
import type { CareerTalentApplicationListItem } from '@/shared/api/generated/careers/schemas/careerTalentApplicationListItem'
import type { CareerTalentApplicationListItemJobInterest } from '@/shared/api/generated/careers/schemas/careerTalentApplicationListItemJobInterest'
import type { List15Params } from '@/shared/api/generated/careers/schemas/list15Params'
import { List15CareerType } from '@/shared/api/generated/careers/schemas/list15CareerType'
import { List15JobInterestItem } from '@/shared/api/generated/careers/schemas/list15JobInterestItem'
import { List15Status } from '@/shared/api/generated/careers/schemas/list15Status'

import { ADMIN_LIST_PAGE_SIZE } from '@/shared/lib/admin-infinite-list'

export const APPLICANT_LIST_PAGE_SIZE = ADMIN_LIST_PAGE_SIZE

/** API 문자열: null/undefined/빈·공백만 → null. `""` 로 바꾸지 않는다. */
function mapApiNullableString(value: string | null | undefined): string | null {
  if (value == null) return null
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : null
}

/** @deprecated 이름만 구분; 동작은 mapApiNullableString 과 동일 */
function mapApiPiiString(value: string | null | undefined): string | null {
  return mapApiNullableString(value)
}

const JOB_INTEREST: Record<CareerTalentApplicationListItemJobInterest, RecruitJobInterest> = {
  MANAGEMENT_PLANNING: 'managementPlanning',
  PR_DESIGN: 'prDesign',
  ACCOUNTING: 'accounting',
  HR_ADMIN: 'hrAdmin',
  EDUCATION_OPS: 'educationOps',
  OTHER: 'other',
}

const JOB_INTEREST_TO_API: Record<RecruitJobInterest, List15JobInterestItem> = {
  managementPlanning: List15JobInterestItem.MANAGEMENT_PLANNING,
  prDesign: List15JobInterestItem.PR_DESIGN,
  accounting: List15JobInterestItem.ACCOUNTING,
  hrAdmin: List15JobInterestItem.HR_ADMIN,
  educationOps: List15JobInterestItem.EDUCATION_OPS,
  other: List15JobInterestItem.OTHER,
}

function mapStatus(status: string | undefined): RecruitApplicantStatus | null {
  if (status === 'PENDING') return 'pending'
  if (status === 'CONFIRMED') return 'confirmed'
  return null
}

function mapCareer(careerType: string | undefined): RecruitCareerType | null {
  if (careerType === 'NEWBIE') return 'newbie'
  if (careerType === 'EXPERIENCED') return 'experienced'
  return null
}

export function mapCareerTalentApplicationListItem(
  row: CareerTalentApplicationListItem,
): RecruitApplicant | null {
  if (row.id == null) return null
  const status = mapStatus(row.status)
  const jobInterest = row.jobInterest ? JOB_INTEREST[row.jobInterest] : undefined
  const careerType = mapCareer(row.careerType)
  if (!status || !jobInterest || !careerType) return null
  return {
    id: String(row.id),
    status,
    jobInterest,
    applicantName: mapApiPiiString(row.name),
    phone: mapApiPiiString(row.phone),
    email: mapApiPiiString(row.email),
    careerType,
    appliedAt: row.appliedAt ?? '',
    confirmedAt: row.confirmedAt ?? null,
    version: row.version ?? 0,
  }
}

/**
 * 목록·엑셀 조회 파라미터. 관심 직무는 여러 개를 쉼표로 이어 보낸다(#103, 예: `EDUCATION_OPS,ACCOUNTING`).
 * 생성 타입은 배열이지만 axios 기본 직렬화(`jobInterest[]=…`)는 서버가 받지 못하므로 `jobInterest`만 문자열로 바꿔 둔다.
 */
export type TalentApplicationListParams = Omit<List15Params, 'jobInterest'> & {
  jobInterest?: string
}

export function toTalentApplicationListParams(
  filter?: RecruitApplicantListFilter,
  page = 0,
  size = APPLICANT_LIST_PAGE_SIZE,
): TalentApplicationListParams {
  const params: TalentApplicationListParams = {
    page,
    size,
  }
  if (filter?.status === 'pending') params.status = List15Status.PENDING
  if (filter?.status === 'confirmed') params.status = List15Status.CONFIRMED
  if (filter?.jobInterest?.length) {
    params.jobInterest = filter.jobInterest.map(value => JOB_INTEREST_TO_API[value]).join(',')
  }
  const name = filter?.applicantName?.trim()
  if (name) params.name = name
  const phone = filter?.phone?.trim()
  if (phone) params.phone = phone
  const email = filter?.email?.trim()
  if (email) params.email = email
  if (filter?.careerType === 'newbie') params.careerType = List15CareerType.NEWBIE
  if (filter?.careerType === 'experienced') params.careerType = List15CareerType.EXPERIENCED
  if (filter?.appliedFrom) params.appliedFrom = filter.appliedFrom
  if (filter?.appliedTo) params.appliedTo = filter.appliedTo
  if (filter?.confirmedFrom) params.confirmedFrom = filter.confirmedFrom
  if (filter?.confirmedTo) params.confirmedTo = filter.confirmedTo
  return params
}

/** 엑셀 export — 목록과 같은 필터, page/size 없음 (BE `/export` 가 전체를 내려준다). */
export function toTalentApplicationExportParams(
  filter?: RecruitApplicantListFilter,
): Omit<TalentApplicationListParams, 'page' | 'size'> {
  const params: Partial<TalentApplicationListParams> = { ...toTalentApplicationListParams(filter) }
  delete params.page
  delete params.size
  return params
}

const EDUCATION_LEVEL: Record<
  Exclude<CareerTalentApplicationDetailResponseEducationLevel, null>,
  RecruitEducationLevel
> = {
  HIGH_SCHOOL: 'highSchool',
  COLLEGE: 'college',
  UNIVERSITY: 'university',
  MASTER: 'master',
  DOCTOR: 'doctor',
  OTHER: 'other',
}

export function mapCareerTalentApplicationDetail(
  row: CareerTalentApplicationDetailResponse,
): RecruitApplicantDetail | null {
  if (row.id == null) return null
  const status = mapStatus(row.status)
  const jobInterest = row.jobInterest
    ? JOB_INTEREST[row.jobInterest as CareerTalentApplicationListItemJobInterest]
    : undefined
  const careerType = mapCareer(row.careerType)
  if (!status || !jobInterest || !careerType) return null
  const educationLevel = row.educationLevel ? EDUCATION_LEVEL[row.educationLevel] : undefined
  const attachmentFileName = mapApiNullableString(row.attachmentOriginalName)
  const firstAttachment = (row.attachments ?? []).find(
    item => item.assetId != null && item.assetId > 0,
  )
  return {
    id: String(row.id),
    status,
    jobInterest,
    applicantName: mapApiPiiString(row.name),
    phone: mapApiPiiString(row.phone),
    email: mapApiPiiString(row.email),
    careerType,
    appliedAt: row.appliedAt ?? '',
    confirmedAt: row.confirmedAt ?? null,
    version: row.version ?? 0,
    addressRoad: mapApiPiiString(row.addressRoad),
    addressDetail: mapApiPiiString(row.addressDetail),
    educationLevel: educationLevel ?? null,
    schoolName: mapApiNullableString(row.schoolName),
    major: mapApiNullableString(row.major),
    educationInfo: mapApiNullableString(row.educationInfo),
    careerInfo: mapApiNullableString(row.careerInfo),
    privacyAgreed: row.privacyAgreed === true,
    attachmentFileName,
    attachmentAssetId: attachmentFileName ? firstAttachment?.assetId : undefined,
    confirmedByName: row.confirmedByName?.trim() ? row.confirmedByName.trim() : null,
  }
}

export function toNumericId(id: string): number {
  const numericId = Number(id)
  if (!Number.isInteger(numericId) || numericId <= 0) {
    throw new Error('지원자 id가 올바르지 않습니다.')
  }
  return numericId
}
