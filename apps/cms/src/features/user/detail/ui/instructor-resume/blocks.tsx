/**
 * 강사 이력서 — 학력/경력/자격 카드 본문 (신청 강사 상세·회원 상세 공용)
 */

import type {
  ApplicantInstructorRow,
  ApplicantInstructorCareerDetail,
  ApplicantInstructorEducationItem,
  ApplicantInstructorJaKoreaActivity,
} from '@/features/program/shared/model/applicant-instructor'
import dayjs from 'dayjs'
import { formatDateDot } from '@/shared/utils/date'
import {
  formatInstructorEducationLevelDisplay,
  isInstructorMaskedPlaceholder,
} from '@/features/user/api/map-instructor-activity-display'
import {
  INSTRUCTOR_RESUME_EMPTY_DISPLAY,
  InstructorResumeListCard,
  InstructorResumeTimelineRow,
} from './timeline-row'
import './resume.css'

export const INSTRUCTOR_RESUME_NO_DATA = '-'
/** 카드 본문·필드 빈 값 표시 */
export { INSTRUCTOR_RESUME_EMPTY_DISPLAY }

const EDUCATION_TYPE_PRIORITY: Record<string, number> = {
  graduate: 4,
  college4: 3,
  college23: 2,
  high: 1,
  대학원: 4,
  '대학교 4년제': 3,
  '대학 4년제': 3,
  '4년제 졸업': 3,
  '4년제 휴학': 3,
  '4년제 중퇴': 3,
  '대학교 2·3년제': 2,
  '대학교 2, 3년제': 2,
  '대학 2・3년제': 2,
  '2년제 졸업': 2,
  고등학교: 1,
  '고등학교 졸업': 1,
}

function educationTypePriority(schoolType: string | undefined): number {
  const raw = schoolType?.trim()
  if (!raw) return -1
  if (raw in EDUCATION_TYPE_PRIORITY) return EDUCATION_TYPE_PRIORITY[raw]!
  const mapped = getEducationLevelBadge(undefined, raw)
  return EDUCATION_TYPE_PRIORITY[mapped] ?? -1
}

/** educations 배열에서 최종(최고) 학력 1건 */
export function resolveFinalEducationItem(
  d: ApplicantInstructorRow
): ApplicantInstructorEducationItem | null {
  const items = d.educations ?? []
  if (items.length === 0) return null

  let best: ApplicantInstructorEducationItem | null = null
  let bestPriority = -1
  for (const item of items) {
    const priority = educationTypePriority(item.schoolType)
    const effectivePriority = item.schoolName?.trim() ? Math.max(priority, 0) : priority
    if (effectivePriority >= bestPriority) {
      best = item
      bestPriority = effectivePriority
    }
  }
  return best
}

function resolveFinalSchoolName(
  d: ApplicantInstructorRow,
  finalItem?: ApplicantInstructorEducationItem | null
): string | undefined {
  const fromItem = finalItem?.schoolName?.trim()
  if (fromItem && !isInstructorMaskedPlaceholder(fromItem)) return fromItem

  const fromField = d.educationSchoolName?.trim()
  if (fromField && fromField !== '-' && !isInstructorMaskedPlaceholder(fromField)) {
    return fromField
  }
  return undefined
}

/** 학교 구분만 — 졸업·재학 등 상태 제외 */
export function getEducationSchoolTypeLabel(educationLevel?: string, schoolType?: string): string {
  if (schoolType?.trim()) {
    return getEducationLevelBadge(undefined, schoolType.trim())
  }
  const raw = educationLevel?.trim()
  if (!raw) return '-'
  const display = formatInstructorEducationLevelDisplay(raw) ?? raw
  const [typePart] = display.split(/\s*\/\s*/)
  const normalized = typePart?.trim() || display.trim()
  return getEducationLevelBadge(normalized) || normalized || '-'
}

export type FinalEducationDisplay = {
  period?: string
  schoolName: string
  major?: string
}

/** 학력 카드 — 최종 학교 1행 (학교명·기간·전공, 상태 미노출) */
export function resolveFinalEducationDisplay(
  d: ApplicantInstructorRow
): FinalEducationDisplay | null {
  const final = resolveFinalEducationItem(d)
  const schoolName = resolveFinalSchoolName(d, final)
  if (!schoolName) return null

  const period = final ? formatEducationPeriod(final) : undefined
  const periodDisplay = period && period !== '-' ? period : undefined
  const major = final?.major?.trim()

  return {
    ...(periodDisplay ? { period: periodDisplay } : {}),
    schoolName:
      formatEducationSchoolNameDisplay(
        schoolName,
        final?.schoolType ?? getEducationSchoolTypeLabel(d.educationLevel)
      ) ?? schoolName,
    ...(major ? { major } : {}),
  }
}

export function getEducationLevelBadge(educationLevel?: string, schoolType?: string): string {
  const raw = schoolType ?? educationLevel ?? ''
  const map: Record<string, string> = {
    '4년제 졸업': '대학교 4년제',
    '2년제 졸업': '대학교 2년제',
    '고등학교 졸업': '고등학교',
    '4년제 휴학': '대학교 4년제',
    '4년제 중퇴': '대학교 4년제',
    대학원: '대학원',
    '대학 4년제': '대학교 4년제',
    '대학 2・3년제': '대학교 2·3년제',
    고등학교: '고등학교',
    중학교: '중학교',
  }
  return map[raw] || raw || '-'
}

/**
 * 학력 행의 학교명 — 마스킹된 이름(`**대학교`)은 어느 과정인지 알 수 없어 학교 구분을 괄호로 붙인다.
 * 시안 표기: `**대학교(대학교4년제)` (괄호 앞·안 공백 없음). 고등학교는 이름에 구분이 드러나 붙이지 않는다.
 */
export function formatEducationSchoolNameDisplay(
  schoolName: string | undefined,
  schoolType: string | undefined
): string | undefined {
  const name = schoolName?.trim()
  if (!name) return undefined
  if (!name.includes('*')) return name
  const rawType = schoolType?.trim()
  if (!rawType) return name
  const typeLabel = getEducationLevelBadge(undefined, rawType)
  if (typeLabel === '-' || typeLabel === '고등학교' || typeLabel === '중학교') return name
  return `${name}(${typeLabel.replace(/\s+/g, '')})`
}

export function formatEducationPeriod(item: ApplicantInstructorEducationItem): string {
  const start = item.enrollmentYear
  const end = item.graduationYear
  if (!start) return '-'
  if (!end) return start
  return `${start} ~ ${end}`
}

const CAREER_MONTH_PARSE_FORMATS = ['YYYY-MM', 'YYYY.MM', 'YYYY-MM-DD', 'YYYY'] as const

/** API `YYYY-MM` · legacy `YYYY.MM` 등 경력 월 파싱 */
export function parseCareerYearMonth(
  raw: string | undefined
): { year: number; month: number } | null {
  const trimmed = raw?.trim()
  if (!trimmed) return null
  const parsed = dayjs(trimmed, [...CAREER_MONTH_PARSE_FORMATS], true)
  if (!parsed.isValid()) return null
  return { year: parsed.year(), month: parsed.month() + 1 }
}

function getMonthsBetweenCareerDates(from: string, to: string): number | null {
  const start = parseCareerYearMonth(from)
  const end = parseCareerYearMonth(to)
  if (!start || !end) return null
  return (end.year - start.year) * 12 + (end.month - start.month)
}

/** 시안: 경력 월은 `YYYY.MM` (API `YYYY-MM`) */
function formatCareerYearMonth(raw: string): string {
  const ym = parseCareerYearMonth(raw)
  return ym ? `${ym.year}.${String(ym.month).padStart(2, '0')}` : raw
}

export function formatCareerPeriod(item: ApplicantInstructorCareerDetail): string {
  const rawStart = item.startDate
  if (!rawStart) return '-'
  const start = formatCareerYearMonth(rawStart)
  if (item.isCurrent) return `${start} ~ 재직중`
  const rawEnd = item.endDate
  if (!rawEnd) return start
  const end = formatCareerYearMonth(rawEnd)
  const months = getMonthsBetweenCareerDates(rawStart, rawEnd)
  if (months == null) return `${start} ~ ${end}`
  const durationLabel = months > 0 ? `(${formatCareerDurationSummary(months)})` : ''
  return `${start} ~ ${end}${durationLabel}`
}

export function getTotalCareerMonths(items: ApplicantInstructorCareerDetail[] | undefined): number {
  if (!items?.length) return 0
  const today = dayjs()
  let totalMonths = 0
  for (const item of items) {
    const start = parseCareerYearMonth(item.startDate)
    if (!start) continue
    const end = item.isCurrent
      ? { year: today.year(), month: today.month() + 1 }
      : parseCareerYearMonth(item.endDate)
    if (!end) continue
    totalMonths += (end.year - start.year) * 12 + (end.month - start.month)
  }
  return Math.max(0, totalMonths)
}

/** 기간 합계 — `7개월` · `3년` · `3년 7개월` */
export function formatCareerDurationSummary(totalMonths: number): string {
  if (totalMonths < 12) return `${totalMonths}개월`
  const years = Math.floor(totalMonths / 12)
  const months = totalMonths % 12
  return months > 0 ? `${years}년 ${months}개월` : `${years}년`
}

export function getTotalCareerYears(items: ApplicantInstructorCareerDetail[] | undefined): number {
  return Math.floor(getTotalCareerMonths(items) / 12)
}

export function instructorEducationSectionDescription(d: ApplicantInstructorRow): string {
  const final = resolveFinalEducationItem(d)
  const schoolTypeLabel = getEducationSchoolTypeLabel(d.educationLevel, final?.schoolType)
  const hasEducation =
    resolveFinalSchoolName(d, final) != null ||
    final?.schoolType != null ||
    Boolean(d.educationLevel?.trim())
  return hasEducation ? schoolTypeLabel : ''
}

export function instructorCareerSectionDescription(d: ApplicantInstructorRow): string {
  if (d.instructorCareerLevel === 'new') return '신입'
  if ((d.careerDetails?.length ?? 0) === 0) return ''
  return formatCareerDurationSummary(getTotalCareerMonths(d.careerDetails))
}

const JA_KOREA_ACTIVITY_DATE_PARSE_FORMATS = [
  'YYYY-MM-DD',
  'YYYY-MM',
  'YYYY.MM.DD',
  'YYYY.MM',
  'YYYY',
] as const

function formatJaKoreaActivityDate(raw: string | undefined): string | undefined {
  const trimmed = raw?.trim()
  if (!trimmed) return undefined
  const parsed = dayjs(trimmed, [...JA_KOREA_ACTIVITY_DATE_PARSE_FORMATS], true)
  if (!parsed.isValid()) return trimmed
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed) || /^\d{4}\.\d{2}\.\d{2}$/.test(trimmed)) {
    return formatDateDot(parsed)
  }
  return parsed.format('YYYY.MM')
}

export function formatJaKoreaActivityPeriod(item: ApplicantInstructorJaKoreaActivity): string {
  const start = formatJaKoreaActivityDate(item.periodStart)
  if (!start) return '-'
  const end = formatJaKoreaActivityDate(item.periodEnd)
  if (!end) return start
  return `${start} ~ ${end}`
}

export function instructorJaKoreaSectionDescription(d: ApplicantInstructorRow): string {
  const n = d.jaKoreaActivities?.length ?? 0
  return n > 0 ? `${n}개` : ''
}

export function instructorQualificationsSectionDescription(d: ApplicantInstructorRow): string {
  return (d.qualifications?.length ?? 0) > 0 ? `${d.qualifications?.length}개` : ''
}

export function instructorAwardsSectionDescription(d: ApplicantInstructorRow): string {
  const n = d.awards?.length ?? 0
  return n > 0 ? `${n}개` : ''
}

export function InstructorResumeEducationCardBody({ d }: { d: ApplicantInstructorRow }) {
  const items = (d.educations ?? []).filter(
    item => item.schoolName?.trim() || item.schoolType?.trim()
  )

  if (items.length > 1) {
    return (
      <InstructorResumeListCard
        items={items}
        renderRow={(item, idx) => {
          const row = item
          const period = formatEducationPeriod(row)
          return (
            <InstructorResumeTimelineRow
              key={idx}
              dateLabel={period !== '-' ? period : '-'}
              dateLayout="range"
              primary={formatEducationSchoolNameDisplay(row.schoolName, row.schoolType)}
              secondary={row.major?.trim()}
              fallbackLabel={row.schoolType}
            />
          )
        }}
      />
    )
  }

  const display = resolveFinalEducationDisplay(d)

  return (
    <InstructorResumeListCard
      items={display ? [display] : []}
      renderRow={(item, idx) => {
        const row = item
        return (
          <InstructorResumeTimelineRow
            key={idx}
            dateLabel={row.period ?? '-'}
            dateLayout="range"
            primary={row.schoolName}
            secondary={row.major}
          />
        )
      }}
    />
  )
}

export function InstructorResumeJaKoreaCardBody({ d }: { d: ApplicantInstructorRow }) {
  const items = d.jaKoreaActivities ?? []
  return (
    <InstructorResumeListCard
      items={items}
      renderRow={(item, idx) => {
        const row = item
        return (
          <InstructorResumeTimelineRow
            key={idx}
            dateLabel={formatJaKoreaActivityPeriod(row)}
            dateLayout="range"
            primary={row.title}
            secondary={row.note}
          />
        )
      }}
    />
  )
}

export function InstructorResumeCareerCardBody({ d }: { d: ApplicantInstructorRow }) {
  const items = d.careerDetails ?? []
  return (
    <InstructorResumeListCard
      items={items}
      renderRow={(item, idx) => {
        const row = item
        const period = formatCareerPeriod(row)
        return (
          <InstructorResumeTimelineRow
            key={idx}
            dateLabel={period}
            dateLayout={period.includes(' ~ ') ? 'range' : 'compact'}
            primary={row.companyName}
            secondary={row.role}
          />
        )
      }}
    />
  )
}

export function InstructorResumeQualificationsCardBody({ d }: { d: ApplicantInstructorRow }) {
  const items = d.qualifications ?? []
  return (
    <InstructorResumeListCard
      items={items}
      renderRow={(item, idx) => {
        const row = item
        return (
          <InstructorResumeTimelineRow
            key={idx}
            dateLabel={row.year ?? INSTRUCTOR_RESUME_EMPTY_DISPLAY}
            dateLayout="compact"
            primary={row.name}
            secondary={row.issuer}
          />
        )
      }}
    />
  )
}

export function InstructorResumeAwardsCardBody({ d }: { d: ApplicantInstructorRow }) {
  const items = d.awards ?? []
  return (
    <InstructorResumeListCard
      items={items}
      renderRow={(item, idx) => {
        const row = item
        return (
          <InstructorResumeTimelineRow
            key={idx}
            dateLabel={row.year ?? INSTRUCTOR_RESUME_EMPTY_DISPLAY}
            dateLayout="compact"
            primary={row.name}
            secondary={row.issuer}
          />
        )
      }}
    />
  )
}

const INSTRUCTOR_FREE_WRITING_SECTIONS: ReadonlyArray<{
  title: string
  getContent: (d: ApplicantInstructorRow) => string | undefined
}> = [
  { title: '1. 자기소개 및 지원동기', getContent: row => row.freeWriting1 },
  {
    title: '2. 청소년 경제 교육의 중요성에 대해 본인의 생각을 구체적으로 작성해 주세요.',
    getContent: row => row.freeWriting2,
  },
  {
    title:
      '3. 청소년과 소통할 때 가장 중요하다고 생각하는 점은 무엇이며, 이를 실천하기 위해 어떤 노력을 하는지 작성해 주세요.',
    getContent: row => row.freeWriting3,
  },
  {
    title:
      '4. 교육 중 예기치 않은 상황(예: 수업 분위기 저하, 참여도 부족 등)이 발생했을 때 대처한 사례가 있다면 공유해 주세요.',
    getContent: row => row.freeWriting4,
  },
]

export function InstructorResumeFreeWritingSections({ d }: { d: ApplicantInstructorRow }) {
  return (
    <div className="instructor-resume-free-writing-stack">
      {INSTRUCTOR_FREE_WRITING_SECTIONS.map((spec, idx) => {
        const raw = spec.getContent(d)
        const text = raw != null && String(raw).trim() !== '' ? raw : INSTRUCTOR_RESUME_NO_DATA
        return (
          <section
            key={idx}
            className="instructor-resume-section instructor-resume-section--free-writing"
          >
            <div className="info-section-title">{spec.title}</div>
            <div className="instructor-resume-card">
              <p className="instructor-resume-free-writing-text">{text}</p>
            </div>
          </section>
        )
      })}
    </div>
  )
}
