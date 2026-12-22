import { useEffect, useState, type CSSProperties } from 'react'
import { flushSync } from 'react-dom'
import type { Dayjs } from 'dayjs'
import { ParticipantRecruitmentAnnouncementPublishedRadios } from '@/features/program/shared/ui/participant-recruitment-announcement-published-radios'
import {
  GEMINI_RECRUITMENT_EDUCATION_FORM_OPTIONS,
  GEMINI_RECRUITMENT_EDUCATION_TARGET_OPTIONS,
  type GeminiRecruitmentEducationForm,
} from '../../lib/recruitment/add-form-options'
import type { GeminiRecruitmentFormFieldValues } from '../../lib/recruitment/format-recruitment-fields'
import {
  formatEducationForm,
  formatEducationTargetLevels,
  formatInquiryContact,
  formatMinStudentCount,
  formatNotes,
  formatOptionalText,
} from '../../lib/recruitment/format-recruitment-fields'
import { formatRecruitmentPeriodRange } from '../../lib/recruitment/format-period'
import { DetailInfoForm } from '@/shared/components/detail-info-form'
import { GEMINI_RECRUITMENT_VALIDATION_KEYS } from '../../lib/recruitment/validation-keys'
import { renderDetailInfoPipeSeparated } from '@/features/program/shared/ui/program-detail-td-divider'
import { CmsCheckbox } from '@/shared/ui/cms-checkbox'
import { CmsInput } from '@/shared/ui/cms-input'
import { CmsPhoneInput } from '@/shared/ui/cms-phone-input'
import { CmsNumericInput } from '@/shared/ui/numeric-input'
import { CmsRadio, CmsRadioGroup } from '@/shared/ui/cms-radio'
import { CmsSelect } from '@/shared/ui/cms-select'
import {
  GeminiDeferredCmsInput,
  GeminiDeferredCmsPhoneInput,
} from './gemini-recruitment-deferred-text-input'
import { GeminiRecruitmentPeriodDatePicker } from './gemini-recruitment-period-date-picker'

const MAX_SUFFIX_CLASS = 'detail-info-form-inputs-wrapper-no-gap'
const RECRUITMENT_RADIO_CLASS = 'program-detail-info-tab__recruitment-radio'

/** 문의처 입력 폭·라벨 간격 — 템플릿 관리 모집 폼 시안(5798:96247)만 200·6, 생략 시 240·8 */
export type GeminiInquiryInputLayout = { inputWidth: number; labelGap: number }

const inquiryColumnStyle: CSSProperties = {
  display: 'flex',
  minWidth: 0,
  alignItems: 'center',
  gap: 8,
}

function InquiryContactColumn({
  label,
  placeholder,
  value,
  onChange,
  phone,
  deferTextCommit,
  layout,
}: {
  label: string
  placeholder: string
  value: string
  onChange: (next: string) => void
  phone?: boolean
  deferTextCommit?: boolean
  layout?: GeminiInquiryInputLayout
}) {
  const columnStyle = layout ? { ...inquiryColumnStyle, gap: layout.labelGap } : inquiryColumnStyle
  const inputWidth = layout?.inputWidth ?? 240
  if (deferTextCommit) {
    const Deferred = phone ? GeminiDeferredCmsPhoneInput : GeminiDeferredCmsInput
    return (
      <div style={columnStyle}>
        <span className="nowrap" style={{ flexShrink: 0 }}>
          {label}
        </span>
        <Deferred
          inputSize="small"
          width={inputWidth}
          placeholder={placeholder}
          value={value}
          onCommit={onChange}
        />
      </div>
    )
  }
  const InputComponent = phone ? CmsPhoneInput : CmsInput
  return (
    <div style={columnStyle}>
      <span className="nowrap" style={{ flexShrink: 0 }}>
        {label}
      </span>
      <InputComponent
        inputSize="small"
        width={inputWidth}
        placeholder={placeholder}
        value={value}
        onChange={e => onChange(e.target.value)}
      />
    </div>
  )
}

export type GeminiRecruitmentInstitutionFieldsProps = {
  mode: 'view' | 'edit'
  values: GeminiRecruitmentFormFieldValues
  onChange?: (patch: Partial<GeminiRecruitmentFormFieldValues>) => void
  showAnnouncementRow?: boolean
  applicationPeriod?: [Dayjs | null, Dayjs | null] | null
  applicationPeriodStartLocked?: boolean
  onApplicationPeriodChange?: (dates: [Dayjs | null, Dayjs | null] | null) => void
  trainingRequestPeriod?: [Dayjs | null, Dayjs | null] | null
  onTrainingRequestPeriodChange?: (dates: [Dayjs | null, Dayjs | null] | null) => void
  onMinStudentCountChange?: (value: string) => void
  /** true면 텍스트 타이핑은 blur 때 draft commit (수정 모드 TipTap 격리) */
  deferTextCommit?: boolean
  /** 템플릿 관리 모집 폼 — 교육 대상을 고정 값 셀렉트로 표시(선택지 1개, 시안 5798:96247) */
  fixedEducationTargetLabel?: string
  /** 템플릿 관리 모집 폼 — 시안 placeholder(5798:96247). 없으면 기존 문구 */
  placeholderOverrides?: {
    title?: string
    applicationPeriod?: string
    trainingRequestPeriod?: string
  }
  /** 템플릿 관리 모집 폼 — 문의처 입력 폭·라벨 간격(시안 5798:96247). 없으면 기존 240·8 */
  inquiryInputLayout?: GeminiInquiryInputLayout
}

export function GeminiRecruitmentInstitutionFields({
  mode,
  values,
  onChange,
  showAnnouncementRow = true,
  applicationPeriod = null,
  applicationPeriodStartLocked = false,
  onApplicationPeriodChange,
  trainingRequestPeriod = null,
  onTrainingRequestPeriodChange,
  onMinStudentCountChange,
  deferTextCommit = false,
  fixedEducationTargetLabel,
  placeholderOverrides,
  inquiryInputLayout,
}: GeminiRecruitmentInstitutionFieldsProps) {
  const titlePlaceholder = placeholderOverrides?.title ?? '공고명을 입력해 주세요'
  const applicationPeriodPlaceholder =
    placeholderOverrides?.applicationPeriod ?? '기관 모집 기간을 선택해 주세요'
  const trainingRequestPeriodPlaceholder =
    placeholderOverrides?.trainingRequestPeriod ?? '연수 요청 가능 기간을 선택해 주세요'
  const isEdit = mode === 'edit' && onChange != null
  const minStudentCountCommitted =
    values.minStudentCount != null ? String(values.minStudentCount) : ''
  const [minStudentCountLocal, setMinStudentCountLocal] = useState(minStudentCountCommitted)
  useEffect(() => {
    setMinStudentCountLocal(minStudentCountCommitted)
  }, [minStudentCountCommitted])
  const minStudentCountInput = deferTextCommit ? minStudentCountLocal : minStudentCountCommitted

  return (
    <>
      {showAnnouncementRow ? (
        <DetailInfoForm.Row type="single">
          <DetailInfoForm.Field
            label="공고 게시 여부"
            validationKey={GEMINI_RECRUITMENT_VALIDATION_KEYS.announcementPublished}
            fullRow
            view="-"
            edit={
              isEdit ? (
                <ParticipantRecruitmentAnnouncementPublishedRadios
                  value={values.announcementPublished}
                  onChange={next => onChange({ announcementPublished: next })}
                />
              ) : undefined
            }
          />
        </DetailInfoForm.Row>
      ) : null}

      <DetailInfoForm.Row type="single">
        <DetailInfoForm.Field
          label="공고명"
          validationKey={GEMINI_RECRUITMENT_VALIDATION_KEYS.title}
          fullRow
          view={formatOptionalText(values.title)}
          edit={
            isEdit ? (
              deferTextCommit ? (
                <GeminiDeferredCmsInput
                  inputSize="small"
                  width="100%"
                  placeholder={titlePlaceholder}
                  value={values.title}
                  onCommit={next => onChange({ title: next })}
                />
              ) : (
                <CmsInput
                  inputSize="small"
                  width="100%"
                  placeholder={titlePlaceholder}
                  value={values.title}
                  onChange={e => onChange({ title: e.target.value })}
                />
              )
            ) : undefined
          }
        />
      </DetailInfoForm.Row>

      <DetailInfoForm.Row type="double">
        <DetailInfoForm.Field
          label="교육 대상"
          validationKey={GEMINI_RECRUITMENT_VALIDATION_KEYS.educationTargetLevels}
          view={fixedEducationTargetLabel ?? formatEducationTargetLevels(values.educationTargetLevels)}
          edit={
            fixedEducationTargetLabel != null ? (
              <CmsSelect
                inputSize="small"
                width={240}
                withAllOption={false}
                options={[{ label: fixedEducationTargetLabel, value: fixedEducationTargetLabel }]}
                value={fixedEducationTargetLabel}
              />
            ) : isEdit ? (
              <CmsSelect
                mode="multiple"
                inputSize="small"
                width={240}
                withAllOption={false}
                placeholder="교육 대상을 선택해 주세요"
                options={GEMINI_RECRUITMENT_EDUCATION_TARGET_OPTIONS}
                value={values.educationTargetLevels}
                onChange={v =>
                  onChange({
                    educationTargetLevels: Array.isArray(v) ? v.map(String) : [],
                  })
                }
              />
            ) : undefined
          }
        />
        <DetailInfoForm.Field
          label="교육 대상 상세"
          validationKey={GEMINI_RECRUITMENT_VALIDATION_KEYS.educationTargetDetail}
          view={formatOptionalText(values.educationTargetDetail)}
          edit={
            isEdit ? (
              deferTextCommit ? (
                <GeminiDeferredCmsInput
                  inputSize="small"
                  width="100%"
                  placeholder="상세 교육 대상을 입력해 주세요"
                  value={values.educationTargetDetail}
                  onCommit={next => onChange({ educationTargetDetail: next })}
                />
              ) : (
                <CmsInput
                  inputSize="small"
                  width="100%"
                  placeholder="상세 교육 대상을 입력해 주세요"
                  value={values.educationTargetDetail}
                  onChange={e => onChange({ educationTargetDetail: e.target.value })}
                />
              )
            ) : undefined
          }
        />
      </DetailInfoForm.Row>

      <DetailInfoForm.Row type="double">
        <DetailInfoForm.Field
          label="기관 모집 기간"
          validationKey={GEMINI_RECRUITMENT_VALIDATION_KEYS.applicationPeriod}
          view={formatRecruitmentPeriodRange(
            values.applicationPeriodStart ?? '',
            values.applicationPeriodEnd ?? ''
          )}
          edit={
            isEdit && onApplicationPeriodChange ? (
              <div className={MAX_SUFFIX_CLASS}>
                <GeminiRecruitmentPeriodDatePicker
                  value={applicationPeriod}
                  onChange={onApplicationPeriodChange}
                  placeholder={applicationPeriodPlaceholder}
                  dateOnly
                  lockedRangeEdge={applicationPeriodStartLocked ? 'start' : undefined}
                />
              </div>
            ) : undefined
          }
        />
        <DetailInfoForm.Field
          label="연수 요청 가능 기간"
          validationKey={GEMINI_RECRUITMENT_VALIDATION_KEYS.trainingRequestPeriod}
          view={formatRecruitmentPeriodRange(
            values.trainingRequestPeriodStart ?? '',
            values.trainingRequestPeriodEnd ?? ''
          )}
          edit={
            isEdit && onTrainingRequestPeriodChange ? (
              <div className={MAX_SUFFIX_CLASS}>
                <GeminiRecruitmentPeriodDatePicker
                  value={trainingRequestPeriod}
                  onChange={onTrainingRequestPeriodChange}
                  placeholder={trainingRequestPeriodPlaceholder}
                />
              </div>
            ) : undefined
          }
        />
      </DetailInfoForm.Row>

      <DetailInfoForm.Row type="double">
        <DetailInfoForm.Field
          label="최소 수강 인원"
          validationKey={GEMINI_RECRUITMENT_VALIDATION_KEYS.minStudentCount}
          view={formatMinStudentCount(values.minStudentCount)}
          edit={
            isEdit && onMinStudentCountChange ? (
              <div className={MAX_SUFFIX_CLASS}>
                <CmsNumericInput
                  inputSize="small"
                  mode="integer"
                  min={0}
                  placeholder="최소 수강 인원을 입력해 주세요"
                  width={120}
                  value={minStudentCountInput}
                  onValueChange={raw => {
                    if (deferTextCommit) {
                      setMinStudentCountLocal(raw)
                      return
                    }
                    onMinStudentCountChange(raw)
                  }}
                  onBlur={
                    deferTextCommit
                      ? () => {
                          if (minStudentCountLocal !== minStudentCountCommitted) {
                            flushSync(() => {
                              onMinStudentCountChange(minStudentCountLocal)
                            })
                          }
                        }
                      : undefined
                  }
                />
                <span style={{ marginLeft: 6 }}>명</span>
              </div>
            ) : undefined
          }
        />
        <DetailInfoForm.Field
          label="교육 형태"
          validationKey={GEMINI_RECRUITMENT_VALIDATION_KEYS.educationForm}
          view={formatEducationForm(values.educationForm)}
          edit={
            isEdit ? (
              <CmsRadioGroup
                size="medium"
                value={values.educationForm}
                onChange={e =>
                  onChange({ educationForm: e.target.value as GeminiRecruitmentEducationForm })
                }
                className={RECRUITMENT_RADIO_CLASS}
              >
                {GEMINI_RECRUITMENT_EDUCATION_FORM_OPTIONS.map(option => (
                  <CmsRadio key={option.value} value={option.value} size="medium">
                    {option.label}
                  </CmsRadio>
                ))}
              </CmsRadioGroup>
            ) : undefined
          }
        />
      </DetailInfoForm.Row>

      <DetailInfoForm.Row type="single">
        <DetailInfoForm.Field
          label="문의처"
          validationKey={GEMINI_RECRUITMENT_VALIDATION_KEYS.inquiry}
          fullRow
          view={renderDetailInfoPipeSeparated(formatInquiryContact(values))}
          edit={
            isEdit ? (
              <div className={MAX_SUFFIX_CLASS}>
                <InquiryContactColumn
                  label="문의처"
                  placeholder="담당 문의처"
                  value={values.inquiryContactName}
                  onChange={next => onChange({ inquiryContactName: next })}
                  deferTextCommit={deferTextCommit}
                  layout={inquiryInputLayout}
                />
                <DetailInfoForm.InputsSeparator />
                <InquiryContactColumn
                  label="Tel"
                  placeholder="문의처 전화번호"
                  value={values.inquiryTel}
                  onChange={next => onChange({ inquiryTel: next })}
                  phone
                  deferTextCommit={deferTextCommit}
                  layout={inquiryInputLayout}
                />
                <DetailInfoForm.InputsSeparator />
                <InquiryContactColumn
                  label="E-mail"
                  placeholder="문의처 이메일"
                  value={values.inquiryEmail}
                  onChange={next => onChange({ inquiryEmail: next })}
                  deferTextCommit={deferTextCommit}
                  layout={inquiryInputLayout}
                />
              </div>
            ) : undefined
          }
        />
      </DetailInfoForm.Row>

      <DetailInfoForm.Row type="single">
        <DetailInfoForm.Field
          label="비고"
          validationKey={GEMINI_RECRUITMENT_VALIDATION_KEYS.notes}
          fullRow
          view={formatNotes(values.notesNotApplicable, values.notes)}
          edit={
            isEdit ? (
              <div className={MAX_SUFFIX_CLASS}>
                <CmsCheckbox
                  checkboxSize="medium"
                  checked={values.notesNotApplicable}
                  onChange={e => {
                    const checked = e.target.checked
                    onChange({
                      notesNotApplicable: checked,
                      ...(checked ? { notes: '' } : {}),
                    })
                  }}
                >
                  해당 없음
                </CmsCheckbox>
                <DetailInfoForm.InputsSeparator />
                {deferTextCommit ? (
                  <GeminiDeferredCmsInput
                    inputSize="small"
                    width="100%"
                    style={{ flex: '1 1 0', minWidth: 0 }}
                    placeholder="비고를 입력해 주세요"
                    value={values.notes}
                    disabled={values.notesNotApplicable}
                    onCommit={next => onChange({ notes: next })}
                  />
                ) : (
                  <CmsInput
                    inputSize="small"
                    width="100%"
                    style={{ flex: '1 1 0', minWidth: 0 }}
                    placeholder="비고를 입력해 주세요"
                    value={values.notes}
                    disabled={values.notesNotApplicable}
                    onChange={e => onChange({ notes: e.target.value })}
                  />
                )}
              </div>
            ) : undefined
          }
        />
      </DetailInfoForm.Row>
    </>
  )
}
