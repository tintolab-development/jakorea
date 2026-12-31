import { useState, type MouseEvent } from 'react'
import { DetailInfoForm } from '@/features/form-template'
import {
  PFButton,
  PFDateInput,
  PFItemDeleteButton,
  PFSelect,
  PFText,
  PFTextInput,
  PFTimeInput,
  type PFSelectOption,
} from '@/shared/ui'
import { resolvePreferredScheduleBlockTitle } from '@jakorea/form-schema/program-application'
import {
  clampEducationScheduleApplyConstraint,
  isIsoDateBeforeSeoulToday,
} from '../../lib/apply-form-schedule'
import {
  patchTrainedTeachersSessionTime,
  readTrainedTeachersSessionCount,
  resizeTrainedTeachersSessionTimes,
} from '../../lib/trained-teachers-preferred-schedule'
import styles from './apply-preferred-schedule.module.css'

/** 교육받은교사 희망 일정 — 차시 1줄(교시 + 시작~종료) */
export type ApplyPreferredScheduleSessionTime = {
  /** 이 차시가 들어가는 학교 시간표 교시 번호(숫자 문자열) */
  classPeriod: string
  /** `HH:mm` */
  startTime: string
  /** `HH:mm` */
  endTime: string
}

export type ApplyPreferredScheduleBlock = {
  date: string
  scheduleOptionId?: string
  session?: string
  classPeriod: string
  /** `HH:mm` */
  startTime: string
  /** `HH:mm` */
  endTime: string
  /**
   * 교육받은교사 — 희망 차시(그날 수업 개수) 셀렉 값. 교시 번호가 아니다.
   * 다른 유형은 쓰지 않는다.
   */
  sessionCount?: string
  /** 교육받은교사 — 차시별 교시·시간 줄. 길이 = sessionCount */
  sessionTimes?: ApplyPreferredScheduleSessionTime[]
}

function createEmptyBlock(): ApplyPreferredScheduleBlock {
  return { date: '', classPeriod: '', startTime: '', endTime: '' }
}

function normalizeHHmm(raw: string): string {
  const trimmed = raw.trim()
  const match = trimmed.match(/^(\d{1,2}):(\d{2})$/)
  if (!match) return trimmed
  const hour = Number(match[1])
  const minute = Number(match[2])
  if (!Number.isFinite(hour) || !Number.isFinite(minute)) return trimmed
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return trimmed
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
}

type ApplyPreferredScheduleAddButtonProps = {
  onClick: () => void
  disabled?: boolean
  children?: string
  /** small — PC 높이 32 (UJAT 기관 「신청 학년 추가」·「수업 진행 시간 추가」, 시안 14298:9104) */
  size?: 'medium' | 'small'
}

/** 단락 카드 제목 우측 — CMS `InstitutionPreferredScheduleCardTitleTrailing` 대응 */
export function ApplyPreferredScheduleAddButton({
  onClick,
  disabled = false,
  children = '희망 교육 일정 추가',
  size = 'medium',
}: ApplyPreferredScheduleAddButtonProps) {
  return (
    <PFButton
      type="button"
      variant="secondary"
      size="medium"
      className={[styles.headerAddButton, size === 'small' ? styles.headerAddButtonSmall : '']
        .filter(Boolean)
        .join(' ')}
      disabled={disabled}
      onClick={(event: MouseEvent<HTMLButtonElement>) => {
        event.stopPropagation()
        onClick()
      }}
    >
      <span className={styles.addButtonLabel}>
        <span className={styles.addButtonIcon} aria-hidden />
        {children}
      </span>
    </PFButton>
  )
}

type PreferenceScheduleFieldsProps = {
  block: ApplyPreferredScheduleBlock
  onPatch: (patch: Partial<ApplyPreferredScheduleBlock>) => void
  minDate: string | null
  maxDate: string | null
  enabledDates: ReadonlySet<string> | null
  showSessionSelect: boolean
  sessionOptions: PFSelectOption[]
  dateOnlyPreferred: boolean
  disabled: boolean
  disabledOptionValues: ReadonlySet<string>
  fixedScheduleOptions: readonly {
    value: string
    label: string
    date: string
    classPeriod: string
    startTime: string
    endTime: string
    session?: string
  }[]
  showSessionUnit: boolean
  showClassPeriodInput: boolean
  datePlaceholder: string
  dateWidth: number
}

/** CMS `PreferenceScheduleFields` — DetailInfoForm 격자(희망 교육일 | 희망 교육 시간) */
function PreferenceScheduleFields({
  block,
  onPatch,
  minDate,
  maxDate,
  enabledDates,
  showSessionSelect,
  sessionOptions,
  dateOnlyPreferred,
  disabled,
  disabledOptionValues,
  fixedScheduleOptions,
  showSessionUnit,
  showClassPeriodInput,
  datePlaceholder,
  dateWidth,
}: PreferenceScheduleFieldsProps) {
  const startTime = normalizeHHmm(block.startTime)
  const endTime = normalizeHHmm(block.endTime)
  const timeLabel =
    showSessionSelect || !showClassPeriodInput ? '희망 교육 시간' : '1차시 희망 교육 시간'

  const dateField =
    fixedScheduleOptions.length > 0 ? (
      <DetailInfoForm.Field
        label="희망 교육 일정"
        view="-"
        edit={
          <PFSelect
            variant="formPage"
            size="large"
            width={420}
            placeholder="희망 교육 일정을 선택해 주세요"
            options={fixedScheduleOptions.map(option => ({
              value: option.value,
              label: option.label,
              disabled: disabledOptionValues.has(option.value),
            }))}
            value={block.scheduleOptionId}
            disabled={disabled}
            onValueChange={next => {
              const selected = fixedScheduleOptions.find(option => option.value === next)
              if (!selected) return
              onPatch({
                scheduleOptionId: selected.value,
                session: selected.session,
                date: selected.date,
                classPeriod: selected.classPeriod,
                startTime: selected.startTime,
                endTime: selected.endTime,
              })
            }}
          />
        }
      />
    ) : (
      <DetailInfoForm.Field
        label="희망 교육일"
        view="-"
        edit={
          <PFDateInput
            variant="formPage"
            size="large"
            picker="date"
            width={dateWidth}
            className={styles.datePicker}
            placeholder={datePlaceholder}
            value={block.date}
            disabled={disabled}
            minDate={minDate}
            maxDate={maxDate}
            enabledDates={enabledDates}
            onValueChange={next => onPatch({ date: next })}
          />
        }
      />
    )

  if (fixedScheduleOptions.length > 0) {
    return <DetailInfoForm.Row type="single">{dateField}</DetailInfoForm.Row>
  }

  if (dateOnlyPreferred) {
    return <DetailInfoForm.Row type="single">{dateField}</DetailInfoForm.Row>
  }

  return (
    <DetailInfoForm.Row type="double">
      {dateField}
      <DetailInfoForm.Field
        label={timeLabel}
        view="-"
        edit={
          <div className={`detail-info-form-inputs-wrapper-no-gap ${styles.timeInputs}`}>
            <div className={styles.sessionRow}>
              {showSessionSelect && !dateOnlyPreferred ? (
                <>
                  <PFSelect
                    variant="formPage"
                    size="large"
                    width={showSessionUnit ? 140 : 120}
                    className={styles.sessionSelect}
                    placeholder="희망 차시"
                    options={sessionOptions}
                    value={block.classPeriod || undefined}
                    disabled={disabled}
                    onValueChange={next => onPatch({ classPeriod: next ?? '' })}
                    aria-label="희망 차시"
                  />
                  {showSessionUnit ? (
                    <PFText as="span" typo="bd-md-md" color="black" className={styles.timeUnit}>
                      교시
                    </PFText>
                  ) : null}
                  <DetailInfoForm.InputsSeparator />
                </>
              ) : showClassPeriodInput ? (
                <>
                  <PFTextInput
                    variant="formPage"
                    size="large"
                    width={120}
                    inputMode="numeric"
                    placeholder="수업 진행 교시"
                    value={block.classPeriod}
                    disabled={disabled}
                    onValueChange={next => onPatch({ classPeriod: next.replace(/[^\d]/g, '') })}
                  />
                  <PFText as="span" typo="bd-md-md" color="black" className={styles.timeUnit}>
                    교시
                  </PFText>
                  <DetailInfoForm.InputsSeparator />
                </>
              ) : null}
            </div>
            <div className={styles.timeRange}>
              <PFTimeInput
                placeholder={showSessionSelect ? '수업 시작' : '시작 시간'}
                value={startTime}
                onValueChange={next => onPatch({ startTime: next })}
                aria-label="시작 시간"
                disabled={disabled}
                width={168}
                className={styles.timePicker}
              />
              <PFText as="span" typo="bd-md-md" color="neutral-cool-500" className={styles.tilde}>
                ~
              </PFText>
              <PFTimeInput
                placeholder={showSessionSelect ? '수업 종료' : '종료 시간'}
                value={endTime}
                onValueChange={next => onPatch({ endTime: next })}
                aria-label="종료 시간"
                disabled={disabled}
                width={168}
                className={styles.timePicker}
              />
            </div>
          </div>
        }
      />
    </DetailInfoForm.Row>
  )
}

type TrainedTeachersScheduleFieldsProps = {
  block: ApplyPreferredScheduleBlock
  onPatch: (patch: Partial<ApplyPreferredScheduleBlock>) => void
  minDate: string | null
  maxDate: string | null
  enabledDates: ReadonlySet<string> | null
  sessionOptions: PFSelectOption[]
  disabled: boolean
  datePlaceholder: string
  dateWidth: number
}

/**
 * 교육받은교사 기간형 — 「희망 교육일 및 차시」(날짜 + 희망 차시) + 차시별 「N차시 희망 교육 시간」(교시 + 시작~종료).
 * 차시마다 교시·시간을 따로 입력한다(연강 아님 가능). 1사1교식 다음 교시 자동 입력은 쓰지 않는다.
 */
function TrainedTeachersScheduleFields({
  block,
  onPatch,
  minDate,
  maxDate,
  enabledDates,
  sessionOptions,
  disabled,
  datePlaceholder,
  dateWidth,
}: TrainedTeachersScheduleFieldsProps) {
  const sessionCount = readTrainedTeachersSessionCount(block)
  const rows = resizeTrainedTeachersSessionTimes(block.sessionTimes, sessionCount)
  const patchRow = (index: number, patch: Partial<ApplyPreferredScheduleSessionTime>) => {
    onPatch({ sessionTimes: patchTrainedTeachersSessionTime(rows, index, patch) })
  }

  return (
    <>
      <DetailInfoForm.Row type="single">
        <DetailInfoForm.Field
          label="희망 교육일 및 차시"
          fullRow
          view="-"
          edit={
            <div className={`detail-info-form-inputs-wrapper-no-gap ${styles.timeInputs}`}>
              <div className={styles.sessionRow}>
                <PFDateInput
                  variant="formPage"
                  size="large"
                  picker="date"
                  width={dateWidth}
                  className={styles.datePicker}
                  placeholder={datePlaceholder}
                  value={block.date}
                  disabled={disabled}
                  minDate={minDate}
                  maxDate={maxDate}
                  enabledDates={enabledDates}
                  onValueChange={next => onPatch({ date: next })}
                />
                <DetailInfoForm.InputsSeparator />
                <PFSelect
                  variant="formPage"
                  size="large"
                  width={140}
                  className={styles.sessionSelect}
                  placeholder="희망 차시"
                  aria-label="희망 차시"
                  options={sessionOptions}
                  value={block.sessionCount || undefined}
                  disabled={disabled}
                  onValueChange={next => {
                    const count = readTrainedTeachersSessionCount({ sessionCount: next ?? '' })
                    onPatch({
                      sessionCount: count > 0 ? String(count) : '',
                      sessionTimes: resizeTrainedTeachersSessionTimes(block.sessionTimes, count),
                    })
                  }}
                />
              </div>
            </div>
          }
        />
      </DetailInfoForm.Row>
      {rows.map((row, index) => {
        const label = `${index + 1}차시 희망 교육 시간`
        return (
          <DetailInfoForm.Row key={index} type="single">
            <DetailInfoForm.Field
              label={label}
              fullRow
              view="-"
              edit={
                <div className={`detail-info-form-inputs-wrapper-no-gap ${styles.timeInputs}`}>
                  <div className={styles.sessionRow}>
                    <PFTextInput
                      variant="formPage"
                      size="large"
                      width={120}
                      inputMode="numeric"
                      placeholder="수업 진행 교시"
                      aria-label={`${label} 교시`}
                      value={row.classPeriod}
                      disabled={disabled}
                      onValueChange={next => patchRow(index, { classPeriod: next.replace(/[^\d]/g, '') })}
                    />
                    <PFText as="span" typo="bd-md-md" color="black" className={styles.timeUnit}>
                      교시
                    </PFText>
                    <DetailInfoForm.InputsSeparator />
                  </div>
                  <div className={styles.timeRange}>
                    <PFTimeInput
                      placeholder="수업 시작"
                      value={normalizeHHmm(row.startTime)}
                      onValueChange={next => patchRow(index, { startTime: next })}
                      aria-label={`${label} 시작`}
                      disabled={disabled}
                      width={168}
                      className={styles.timePicker}
                    />
                    <PFText as="span" typo="bd-md-md" color="neutral-cool-500" className={styles.tilde}>
                      ~
                    </PFText>
                    <PFTimeInput
                      placeholder="수업 종료"
                      value={normalizeHHmm(row.endTime)}
                      onValueChange={next => patchRow(index, { endTime: next })}
                      aria-label={`${label} 종료`}
                      disabled={disabled}
                      width={168}
                      className={styles.timePicker}
                    />
                  </div>
                </div>
              }
            />
          </DetailInfoForm.Row>
        )
      })}
    </>
  )
}

type ApplyPreferredScheduleProps = {
  maxBlocks: number
  value?: ApplyPreferredScheduleBlock[]
  onChange?: (blocks: ApplyPreferredScheduleBlock[]) => void
  /** false면 하단 추가 버튼 숨김 (제목 trailing만 쓸 때) */
  showFooterAddButton?: boolean
  /** 희망 교육일 선택 최소 `YYYY-MM-DD`. null이면 제한 없음 */
  minDate?: string | null
  /** 희망 교육일 선택 최대 `YYYY-MM-DD`. null이면 제한 없음 */
  maxDate?: string | null
  /** 지정 시 이 날짜만 선택 가능 (교육 예정일 구간 합집합) */
  enabledDates?: ReadonlySet<string> | null
  /** 기관 복수+기간 — 모집 1일 최대 차시 희망 차시 셀렉 (CMS institution preferred) */
  showSessionSelect?: boolean
  sessionOptions?: PFSelectOption[]
  /** 일정형 단일 기간 — 희망 교육일만 */
  dateOnlyPreferred?: boolean
  /** 날짜 지정형 교육받은 교사 — 서버 등록 일정 선택지 */
  fixedScheduleOptions?: readonly {
    value: string
    label: string
    date: string
    classPeriod: string
    startTime: string
    endTime: string
    session?: string
  }[]
  /** runtime 일정 계약이 없을 때 일정 입력을 fail-closed 한다. */
  disabled?: boolean
  /** false면 2지망 이후 삭제 버튼을 숨긴다 (고정 지망) */
  allowRemove?: boolean
  /** 희망 차시 셀렉트 옆 「교시」 단위. Gemini·일반 기관은 숨김 (교시는 교육받은교사 전용) */
  showSessionUnit?: boolean
  /**
   * 희망 차시 셀렉트가 없을 때 「수업 진행 교시」 입력. 교육받은교사 전용.
   * 일반 기관(커리큘럼 단일·기간)은 CMS 미리보기처럼 수업 시작~종료만 받는다.
   */
  showClassPeriodInput?: boolean
  datePlaceholder?: string
  dateWidth?: number
  /**
   * 교육받은교사 기간형 — 지망마다 희망 차시(그날 수업 개수) 셀렉 + 차시별 교시·시간 줄.
   * 지정하지 않으면 기존 입력(희망 차시 셀렉 또는 수업 진행 교시 1줄)을 그대로 쓴다.
   */
  trainedTeachersSessionRows?: { sessionOptions: PFSelectOption[] }
}

export function ApplyPreferredSchedule({
  maxBlocks,
  value,
  onChange,
  minDate = null,
  maxDate = null,
  enabledDates = null,
  showSessionSelect = false,
  sessionOptions = [],
  dateOnlyPreferred = false,
  fixedScheduleOptions = [],
  showFooterAddButton = false,
  disabled = false,
  allowRemove = true,
  showSessionUnit = true,
  showClassPeriodInput = true,
  datePlaceholder = '희망 교육 날짜를 선택해 주세요',
  dateWidth = 220,
  trainedTeachersSessionRows,
}: ApplyPreferredScheduleProps) {
  const cap = Math.max(1, Math.min(maxBlocks, 10))
  const [uncontrolled, setUncontrolled] = useState<ApplyPreferredScheduleBlock[]>(() => [
    createEmptyBlock(),
  ])
  const blocks = value ?? uncontrolled
  const setBlocks = (next: ApplyPreferredScheduleBlock[]) => {
    if (onChange) onChange(next)
    else setUncontrolled(next)
  }

  const displayBlocks = blocks.slice(0, cap)
  const selectable = clampEducationScheduleApplyConstraint({
    minDate,
    maxDate,
    enabledDates,
    configured: true,
  })
  const pastFixedOptionValues = new Set(
    fixedScheduleOptions
      .filter(option => isIsoDateBeforeSeoulToday(option.date))
      .map(option => option.value),
  )

  const patchBlock = (index: number, patch: Partial<ApplyPreferredScheduleBlock>) => {
    setBlocks(blocks.map((block, i) => (i === index ? { ...block, ...patch } : block)))
  }

  const removeBlock = (index: number) => {
    if (blocks.length <= 1) {
      setBlocks([createEmptyBlock()])
      return
    }
    setBlocks(blocks.filter((_, i) => i !== index))
  }

  const addBlock = () => {
    if (blocks.length >= cap) return
    setBlocks([...blocks, createEmptyBlock()])
  }

  return (
    <div
      className={[
        styles.root,
        !showSessionUnit ? styles.compactTime : '',
        !allowRemove ? styles.fixedRanks : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {displayBlocks.map((block, index) => {
        const rankTitle = resolvePreferredScheduleBlockTitle(index, displayBlocks.length, cap)
        return (
          <div key={index} className={styles.blockRow}>
            <div className={styles.blockBody}>
              {rankTitle ? (
                <PFText as="p" typo="bd-md-sb" color="black" className={styles.blockTitle}>
                  {rankTitle}
                </PFText>
              ) : null}
              <DetailInfoForm
                title={rankTitle || '희망 교육 일정'}
                hideHeader
                mode="edit"
                className={styles.scheduleForm}
              >
                {trainedTeachersSessionRows && !dateOnlyPreferred && fixedScheduleOptions.length === 0 ? (
                  <TrainedTeachersScheduleFields
                    block={block}
                    onPatch={patch => patchBlock(index, patch)}
                    minDate={selectable.minDate}
                    maxDate={selectable.maxDate}
                    enabledDates={selectable.enabledDates}
                    sessionOptions={trainedTeachersSessionRows.sessionOptions}
                    disabled={disabled}
                    datePlaceholder={datePlaceholder}
                    dateWidth={dateWidth}
                  />
                ) : (
                <PreferenceScheduleFields
                  block={block}
                  onPatch={patch => patchBlock(index, patch)}
                  minDate={selectable.minDate}
                  maxDate={selectable.maxDate}
                  enabledDates={selectable.enabledDates}
                  showSessionSelect={showSessionSelect}
                  sessionOptions={sessionOptions}
                  dateOnlyPreferred={dateOnlyPreferred}
                  disabled={disabled}
                  disabledOptionValues={
                    new Set([
                      ...pastFixedOptionValues,
                      ...displayBlocks
                        .filter((_, selectedIndex) => selectedIndex !== index)
                        .map(selectedBlock => selectedBlock.scheduleOptionId?.trim())
                        .filter((value): value is string => Boolean(value)),
                    ])
                  }
                  fixedScheduleOptions={fixedScheduleOptions}
                  showSessionUnit={showSessionUnit}
                  showClassPeriodInput={showClassPeriodInput}
                  datePlaceholder={datePlaceholder}
                  dateWidth={dateWidth}
                />
                )}
              </DetailInfoForm>
            </div>
            {allowRemove && index > 0 ? (
              <div className={styles.deleteCell}>
                <PFItemDeleteButton
                  aria-label={`${index + 1}지망 삭제`}
                  onClick={() => removeBlock(index)}
                />
              </div>
            ) : null}
          </div>
        )
      })}
      {showFooterAddButton ? (
        <ApplyPreferredScheduleAddButton
          onClick={addBlock}
          disabled={displayBlocks.length >= cap}
        />
      ) : null}
    </div>
  )
}
