import { PFFormField, PFFormFieldRow, PFFormFieldTable, PFText } from '@/shared/ui'
import type { GeminiOfficialDocumentDisplay } from '../lib/official-document-from-answers'
import type {
  ScheduleDateGroup,
  VolunteerApplicationInfoField,
  VolunteerApplicationTextSection,
} from '../lib/volunteer-application-extras-from-answers'
import { InstructorAvailableSchedulesSection } from './instructor-available-schedules-section'
import { PipeSeparatedInlineText } from './pipe-separated-inline-text'
import styles from './content.module.css'

type EducationApplicationContentProps = {
  selfIntroMotivation?: string
  preferredEducationScheduleLabel?: string
  /** 해석된 희망 일정 줄. 있으면 `preferredEducationScheduleLabel`보다 우선 */
  preferredEducationScheduleLines?: readonly string[]
  /** 봉사현황 등 — 일정 미기재 시에도 「진행 희망 교육 일정」 카드 노출 (`-`) */
  alwaysShowPreferredSchedule?: boolean
  /** 강사 프로그램 신청 — `강의 진행 가능일` (성범죄 등 다른 신청 정보는 제외) */
  instructorAvailableScheduleLines?: readonly string[]
  /** 제출 일정 id는 있으나 표시 문구 매핑 실패 — 빈 신청으로 오인하지 않음 */
  instructorAvailableScheduleUnresolved?: boolean
  availableScheduleTitle?: string
  officialDocument?: GeminiOfficialDocumentDisplay | null
  /** 봉사 신청 — 자유 작성 항목 전체. 있으면 `selfIntroMotivation` 단일 섹션 대신 노출 */
  freeTextSections?: readonly VolunteerApplicationTextSection[]
  /** 봉사 신청 — JA 봉사 경험 여부·이전 참여 프로그램 (라벨/값 블록) */
  infoFields?: readonly VolunteerApplicationInfoField[]
  /**
   * 봉사 신청 (Figma 11005:340435) — 「진행 희망 교육 일정 N」 카드 여러 개 대신
   * 제목 + 일정 줄 목록 단일 카드. 미지정이면 기존 카드 목록 그대로.
   */
  scheduleSummaryTitle?: string
  /**
   * 봉사 신청 — 「면접 진행 가능 일정」 회색 카드. 라벨·값 항목과 자유 작성 항목 사이에 둔다.
   * 같은 날짜는 한 줄(`날짜, 시간, 시간`), 강조 항목은 primary 색.
   */
  dateGroupCard?: { title: string; groups: readonly ScheduleDateGroup[] }
}

function resolvePreferredScheduleLines(label: string | undefined): string[] {
  const trimmed = label?.trim() ?? ''
  if (!trimmed) return []
  return trimmed
    .split('\n')
    .map(line => line.trim())
    .filter(Boolean)
}

export function EducationApplicationContent({
  selfIntroMotivation,
  preferredEducationScheduleLabel,
  preferredEducationScheduleLines,
  alwaysShowPreferredSchedule = false,
  instructorAvailableScheduleLines,
  instructorAvailableScheduleUnresolved = false,
  availableScheduleTitle,
  officialDocument,
  freeTextSections,
  infoFields,
  dateGroupCard,
  scheduleSummaryTitle,
}: EducationApplicationContentProps) {
  const intro = selfIntroMotivation?.trim() ?? ''
  const textSections: VolunteerApplicationTextSection[] =
    freeTextSections && freeTextSections.length > 0
      ? [...freeTextSections]
      : intro
        ? [{ key: 'self-intro', title: '자기소개 및 지원동기', body: intro }]
        : []
  const infoRows: VolunteerApplicationTextSection[] = (infoFields ?? []).map(row => ({
    key: row.key,
    title: row.label,
    body: row.value,
  }))
  const instructorLines = instructorAvailableScheduleLines ?? []
  const scheduleLines = instructorLines.length > 0 || instructorAvailableScheduleUnresolved
    ? []
    : preferredEducationScheduleLines && preferredEducationScheduleLines.length > 0
      ? [...preferredEducationScheduleLines]
      : resolvePreferredScheduleLines(preferredEducationScheduleLabel)
  const displayScheduleLines =
    alwaysShowPreferredSchedule && scheduleLines.length === 0 ? ['-'] : scheduleLines
  const hasIntro = textSections.length > 0
  const hasInfoRows = infoRows.length > 0
  const hasInstructorSchedule = instructorLines.length > 0 || instructorAvailableScheduleUnresolved
  const hasSchedule = alwaysShowPreferredSchedule || displayScheduleLines.length > 0

  const hasOfficialDocument = Boolean(officialDocument)
  const hasDateGroupCard = (dateGroupCard?.groups.length ?? 0) > 0

  if (
    !hasIntro &&
    !hasInfoRows &&
    !hasSchedule &&
    !hasInstructorSchedule &&
    !hasOfficialDocument &&
    !hasDateGroupCard
  ) {
    return (
      <PFText as="p" typo="bd-md-rg" color="neutral-cool-600" className={styles.empty}>
        신청 내용이 없습니다.
      </PFText>
    )
  }

  return (
    <div className={styles.root}>
      {hasOfficialDocument && officialDocument ? (
        <PFFormFieldTable>
          <PFFormFieldRow type="double">
            <PFFormField label="공문 필요 여부">{officialDocument.requiredLabel}</PFFormField>
            <PFFormField label="공문 필요 정보">{officialDocument.info}</PFFormField>
          </PFFormFieldRow>
        </PFFormFieldTable>
      ) : null}

      {infoRows.map(section => (
        <TextSection key={section.key} section={section} />
      ))}

      {hasDateGroupCard && dateGroupCard ? (
        <section
          className={[styles.scheduleCard, styles.scheduleSummaryCard].join(' ')}
          aria-label={dateGroupCard.title}
        >
          <PFText as="h2" typo="bd-md-sb" color="black" className={styles.scheduleCardTitle}>
            {dateGroupCard.title}
          </PFText>
          <div className={styles.scheduleSummaryLines}>
            {dateGroupCard.groups.map(group => (
              <PFText
                key={group.key}
                as="p"
                typo="bd-md-rg"
                color="black"
                className={styles.scheduleSummaryLine}
              >
                <DateGroupPart text={group.dateText} highlighted={group.highlighted} />
                {group.times.map(time => (
                  <span key={time.text}>
                    {', '}
                    <DateGroupPart text={time.text} highlighted={time.highlighted} />
                  </span>
                ))}
              </PFText>
            ))}
          </div>
        </section>
      ) : null}

      {textSections.map(section => (
        <TextSection key={section.key} section={section} />
      ))}

      {hasInstructorSchedule ? (
        <InstructorAvailableSchedulesSection
          lines={instructorLines}
          unresolvedPlaceholder={instructorLines.length === 0 && instructorAvailableScheduleUnresolved}
          title={availableScheduleTitle}
        />
      ) : null}

      {hasSchedule && scheduleSummaryTitle ? (
        <section
          className={[styles.scheduleCard, styles.scheduleSummaryCard].join(' ')}
          aria-label={scheduleSummaryTitle}
        >
          <PFText as="h2" typo="bd-md-sb" color="black" className={styles.scheduleCardTitle}>
            {scheduleSummaryTitle}
          </PFText>
          <div className={styles.scheduleSummaryLines}>
            {displayScheduleLines.map((line, index) => (
              <PFText
                key={`schedule-summary-${index + 1}`}
                as="p"
                typo="bd-md-rg"
                color="black"
                className={styles.scheduleSummaryLine}
              >
                {line}
              </PFText>
            ))}
          </div>
        </section>
      ) : null}

      {hasSchedule && !scheduleSummaryTitle ? (
        <div className={styles.scheduleList}>
          {displayScheduleLines.map((line, index) => {
            return (
              <section
                key={`preferred-schedule-${index + 1}`}
                className={styles.scheduleCard}
                aria-label={`진행 희망 교육 일정 ${index + 1}`}
              >
                <PFText as="h2" typo="bd-md-sb" color="black" className={styles.scheduleCardTitle}>
                  진행 희망 교육 일정 {index + 1}
                </PFText>
                <PipeSeparatedInlineText
                  value={line}
                  emphasizeTail
                  className={styles.scheduleValue}
                  partClassName={styles.schedulePart}
                />
              </section>
            )
          })}
        </div>
      ) : null}
    </div>
  )
}

function TextSection({ section }: { section: VolunteerApplicationTextSection }) {
  return (
    <section className={styles.intro}>
      <PFText as="h2" typo="bd-sm-rg" color="neutral-cool-600" className={styles.introTitle}>
        {section.title}
      </PFText>
      <PFText as="p" typo="bd-md-md" color="black" className={styles.introBody}>
        {section.body}
      </PFText>
    </section>
  )
}

function DateGroupPart({ text, highlighted }: { text: string; highlighted: boolean }) {
  if (!highlighted) return text
  return (
    <PFText as="span" typo="bd-md-sb" color="primary-500">
      {text}
    </PFText>
  )
}
