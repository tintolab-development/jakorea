import { useUjatEducationRegionNameResolver } from '@/features/program/api/ujat-education-regions'
import { PFFormField, PFFormFieldRow, PFFormFieldTable, PFText } from '@/shared/ui'
import type { EducationUjatVolunteerApplicationContent } from '../../model/types'
import { hasUjatVolunteerApplicationProfile } from '../../lib/ujat-volunteer-application-content-from-answers'
import { filterBlankMypagePreferredScheduleLines } from '../../lib/mypage-preferred-schedule-lines'
import {
  groupScheduleLabelsByDate,
  type VolunteerApplicationInfoField,
  type VolunteerApplicationTextSection,
} from '../../lib/volunteer-application-extras-from-answers'
import { EducationApplicationContent } from '../content'
import { PipeSeparatedFieldValue } from '../teacher-application-content/pipe-separated-field-value'
import styles from './ujat-volunteer-application-content.module.css'

export type UjatVolunteerApplicationContentProps = {
  profile?: EducationUjatVolunteerApplicationContent
  selfIntroMotivation?: string
  preferredEducationScheduleLabel?: string
  preferredEducationScheduleLines?: readonly string[]
  alwaysShowPreferredSchedule?: boolean
  freeTextSections?: readonly VolunteerApplicationTextSection[]
  infoFields?: readonly VolunteerApplicationInfoField[]
}

function display(value: string): string {
  return value.trim() || '-'
}

export function UjatVolunteerApplicationContent({
  profile,
  selfIntroMotivation,
  preferredEducationScheduleLabel,
  preferredEducationScheduleLines,
  alwaysShowPreferredSchedule = false,
  freeTextSections,
  infoFields,
}: UjatVolunteerApplicationContentProps) {
  const showProfile = hasUjatVolunteerApplicationProfile(profile)
  // 신청 답변은 교육 지역 code(CMS 추가 지역 `CUSTOM_…` 포함)라 공개 교육 지역 목록으로 이름을 찾는다.
  const resolveRegionName = useUjatEducationRegionNameResolver(
    Boolean(profile?.preferredRegion.trim()),
  )
  const hasIntro = Boolean(selfIntroMotivation?.trim())
  const scheduleLines = filterBlankMypagePreferredScheduleLines(preferredEducationScheduleLines ?? [])
  const hasSchedule =
    scheduleLines.length > 0 || Boolean(preferredEducationScheduleLabel?.trim())
  const hasExtras = (freeTextSections?.length ?? 0) > 0 || (infoFields?.length ?? 0) > 0
  const universityGrade = [profile?.universityName, profile?.gradeLabel]
    .map(part => part?.trim() ?? '')
    .filter(Boolean)
    .join(' | ')

  if (!showProfile && !hasIntro && !hasSchedule && !hasExtras) {
    return (
      <PFText as="p" typo="bd-md-rg" color="neutral-cool-600" className={styles.empty}>
        신청 내용이 없습니다.
      </PFText>
    )
  }

  // 시안(Figma 11005:340552): 표는 대학교·전공·지원 경로·지원 형태, 그 아래 라벨·값 항목, 면접 일정 카드, 자유 작성 항목 순
  const profileInfoFields: VolunteerApplicationInfoField[] =
    showProfile && profile
      ? [
          ...(profile.previousTermLabel.trim()
            ? [{ key: 'previous-term', label: '이전 UJAT 활동 기수', value: profile.previousTermLabel }]
            : []),
          { key: 'preferred-region', label: '희망 교육 활동 지역', value: display(resolveRegionName(profile.preferredRegion)) },
          {
            key: 'education-experience',
            label: '교육 진행 경험 여부',
            value: display(profile.educationExperienceLabel),
          },
        ]
      : []
  const interviewLines = (profile?.interviewScheduleLabel ?? '')
    .split('\n')
    .map(line => line.trim())
    .filter(Boolean)
  const interviewGroups = groupScheduleLabelsByDate(
    interviewLines,
    profile?.interviewAssignedLabel,
  )
  const contentInfoFields = [...profileInfoFields, ...(infoFields ?? [])]

  return (
    <div className={styles.root}>
      {showProfile && profile ? (
        <section className={styles.section} aria-label="봉사자 신청 기본 정보">
          <PFFormFieldTable>
            <PFFormFieldRow>
              <PFFormField label="대학교 및 학년" fullWidth>
                {universityGrade ? (
                  <PipeSeparatedFieldValue value={universityGrade} />
                ) : (
                  <p className={styles.fieldValue}>-</p>
                )}
              </PFFormField>
            </PFFormFieldRow>
            <PFFormFieldRow>
              <PFFormField label="대학 전공" fullWidth>
                <p className={styles.fieldValue}>{display(profile.major)}</p>
              </PFFormField>
            </PFFormFieldRow>
            <PFFormFieldRow>
              <PFFormField label="지원 경로" fullWidth>
                <p className={styles.fieldValue}>{display(profile.applicationRouteLabel)}</p>
              </PFFormField>
            </PFFormFieldRow>
            <PFFormFieldRow>
              <PFFormField label="지원 형태" fullWidth>
                <p className={styles.fieldValue}>{display(profile.applicationTypeLabel)}</p>
              </PFFormField>
            </PFFormFieldRow>
          </PFFormFieldTable>
        </section>
      ) : null}

      {contentInfoFields.length > 0 || interviewGroups.length > 0 || hasIntro || hasSchedule || hasExtras ? (
        <EducationApplicationContent
          selfIntroMotivation={selfIntroMotivation}
          preferredEducationScheduleLabel={preferredEducationScheduleLabel}
          preferredEducationScheduleLines={scheduleLines}
          alwaysShowPreferredSchedule={alwaysShowPreferredSchedule && scheduleLines.length > 0}
          freeTextSections={freeTextSections}
          infoFields={contentInfoFields}
          dateGroupCard={
            interviewGroups.length > 0
              ? { title: '면접 진행 가능 일정', groups: interviewGroups }
              : undefined
          }
        />
      ) : null}
    </div>
  )
}
