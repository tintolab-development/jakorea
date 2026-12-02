import { useMemo, useState } from 'react'
import type { RadioChangeEvent } from 'antd'
import type { Dayjs } from 'dayjs'
import dayjs from 'dayjs'
import customParseFormat from 'dayjs/plugin/customParseFormat'
import type { UseFormReturn } from 'react-hook-form'
import type { ProgramDetailEditFormValues } from '@/features/program/shared/model/program-detail-edit-schema'
import type { UjatTypedDetail } from '@/features/program/ujat/api/typed-detail-client'
import type {
  HorizontalTableColumnField,
  HorizontalTableFieldCellValue,
  HorizontalTableParagraph,
  HorizontalTableRowSelection,
  TableBottomConsent,
} from '@/features/template/model/writing-form-draft.schema'
import {
  createEmptyFieldCellValue,
  fieldCellValueToPlainText,
  getEffectiveHorizontalCellField,
  HORIZONTAL_TABLE_INPUT_GUIDANCE_PLACEHOLDER,
  horizontalTableSetFieldCellValue,
  normalizeHorizontalTableParagraph,
  SHORT_ESSAY_MAX_LENGTH,
} from '@/features/template/model/writing-form-draft.schema'
import { PERSONAL_INFO_HORIZONTAL_TABLE_DISCLAIMER_PARAGRAPH_IDS } from '@/features/template/lib/personal-info-horizontal-table-disclaimer-paragraph-ids'
import { ParagraphInput } from '@/features/template/ui/shared/paragraph-input'
import type { PaymentStatementCalculationLinesViewModel } from '@/features/template/model/lecture-fee-calculation-lines-sample'
import type { PaymentStatementBasicInfoAutofillValues } from '@/features/template/ui/form-set/detail-forms/payment-statement-basic-info-detail-form'
import type { LectureFeeCalculationAutofillValues } from '@/features/template/ui/form-set/detail-forms/lecture-fee-calculation-detail-form'
import type { PaymentStatementIssuanceParagraphDisplayMode } from '@/features/template/ui/form-set/payment-statement-issuance/display-mode'
import { PAYMENT_STATEMENT_PRE_CONSENT_IDS } from '@/features/template/model/payment-statement-pre-consent-draft'
import { RECEIPT_PRE_CONSENT_IDS } from '@/features/template/model/receipt-pre-consent-draft'
import { resolveTableBottomConsentRadioValue } from '@/features/template/lib/resolve-table-bottom-consent-radio-value'
import { useIsTemplateManagementScreen } from '@/features/template/ui/template-management/detail-view-mode-context'
import { renderPaymentStatementIssuanceParagraphBody } from '@/features/template/ui/form-set/payment-statement-issuance/paragraph-body'
import { renderApplicantRecruitFormIndividualParagraphBody } from '@/features/template/ui/form-set/recruit-form/individual/paragraph-body'
import { renderApplicantRecruitFormInstitutionParagraphBody } from '@/features/template/ui/form-set/recruit-form/institution/paragraph-body'
import { renderEconomyRecruitFormInstitutionParagraphBody } from '@/features/template/ui/form-set/recruit-form/1c-1s/paragraph-body'
import { renderGeminiRecruitFormParagraphBody } from '@/features/template/ui/form-set/recruit-form/gemini/paragraph-body'
import { renderUjatRecruitFormInstitutionParagraphBody } from '@/features/template/ui/form-set/recruit-form/UJAT-institution/paragraph-body'
import { renderTrainedTeachersRecruitFormInstitutionParagraphBody } from '@/features/template/ui/form-set/recruit-form/trained-teachers-institution/paragraph-body'
import { renderRecruitFormInstructorParagraphBody } from '@/features/template/ui/form-set/recruit-form/instructor/paragraph-body'
import { renderRecruitFormVolunteerParagraphBody } from '@/features/template/ui/form-set/recruit-form/volunteer/paragraph-body'
import { renderUjatRecruitFormVolunteerParagraphBody } from '@/features/template/ui/form-set/recruit-form/UJAT-volunteer/paragraph-body'
import { renderProgramApplicationFormInstitutionParagraphBody } from '@/features/template/ui/form-set/application-form/institution/paragraph-body'
import {
  renderEconomyProgramApplicationParagraphBody,
  type EconomyProgramApplicationParagraphBodyOptions,
} from '@/features/template/ui/form-set/application-form/1c-1s/paragraph-body'
import { renderTrainedTeachersProgramApplicationParagraphBody } from '@/features/template/ui/form-set/application-form/trained-teachers/paragraph-body'
import { renderGeminiVisitingTrainingApplicationFormInstitutionParagraphBody } from '@/features/template/ui/form-set/application-form/gemini-institution/paragraph-body'
import {
  renderGeminiVisitingTrainingApplicationFormInstructorParagraphBody,
  type GeminiVisitingTrainingApplicationFormInstructorBodyOptions,
} from '@/features/template/ui/form-set/application-form/gemini-instructor/paragraph-body'
import { renderUjatProgramApplicationFormInstitutionParagraphBody } from '@/features/template/ui/form-set/application-form/UJAT-institution/paragraph-body'
import {
  renderUjatProgramApplicationFormVolunteerParagraphBody,
  type UjatProgramApplicationVolunteerBodyOptions,
} from '@/features/template/ui/form-set/application-form/UJAT-volunteer/paragraph-body'
import {
  renderProgramApplicationFormInstructorParagraphBody,
  type ProgramApplicationFormInstructorBodyOptions,
} from '@/features/template/ui/form-set/application-form/instructor/paragraph-body'
import {
  renderProgramApplicationFormVolunteerParagraphBody,
  type ProgramApplicationFormVolunteerBodyOptions,
} from '@/features/template/ui/form-set/application-form/volunteer/paragraph-body'
import { renderProgramApplicationFormIndividualParagraphBody } from '@/features/template/ui/form-set/application-form/individual/paragraph-body'
import {
  renderProgramRegistrationParagraphBody,
  type ProgramRegistrationParagraphBodyOptions,
} from '@/features/template/ui/form-set/registration-form/general/paragraph-body'
import { renderUjatProgramRegistrationParagraphBody } from '@/features/template/ui/form-set/registration-form/UJAT/paragraph-body'
import type {
  UjatProgramApplicationGradeClassTimeParagraphOptions,
  UjatProgramApplicationGradeInfoParagraphOptions,
} from '@/features/template/ui/form-set/application-form/UJAT-institution/ujat-program-application-institution-body-options'
import type { ParagraphBodyInteractionMode } from '@/features/template/ui/paragraph/renderers/paragraph-body-interaction-mode'
import { isFormPreviewReadonlyMode } from '@/features/template/ui/paragraph/renderers/paragraph-body-interaction-mode'
import {
  useHideParagraphSelectionChrome,
  useRegistrationApplicationParagraphLayout,
} from '@/features/template/context/paragraph-selection-chrome-context'
import { IdTypeWithInputBody } from '@/features/template/ui/paragraph/single-item/id-type-with-input'
import { CmsRadio, CmsRadioGroup } from '@/shared/ui/cms-radio'
import { CmsCheckbox } from '@/shared/ui/cms-checkbox'
import { CmsSelect } from '@/shared/ui/cms-select'
import { CmsTimePicker } from '@/shared/ui/cms-time-picker'
import '@/features/template/ui/form-editor/form-editor.css'
import '@/features/template/ui/form-editor/form-editor-horizontal-table.css'
import { TextCellInput } from '@/features/template/ui/paragraph/table/text-cell-input'
import { TableCellInlineTextInput } from '@/features/template/ui/paragraph/table/table-cell-inline-text-input'
import { DeferredBorderlessTextArea } from '@/features/template/ui/shared/deferred-borderless-text-area'
import { DeferredCmsInput } from '@/features/template/ui/shared/deferred-cms-input'
import { ParagraphDatePicker } from '@/features/template/ui/shared/paragraph-date-picker'

dayjs.extend(customParseFormat)

/** 좌측 `.form-editor-left`(overflow: auto) 안에서 팝업이 잘리지 않도록 body에 붙임 */
function horizontalTableFieldPopupContainer(): HTMLElement {
  return document.body
}

/** 셀 트리거는 max 249px — rc-picker가 패널 너비를 트리거에 맞추면 7열 캘린더·헤더가 잘림 */
const horizontalTablePickerPopupStyles = {
  popup: {
    root: { minWidth: 300 },
  },
} as const

/** 날짜형/시간형 placeholder — 비어 있을 때만 모드별 기본 */
function dateTimeFieldPlaceholder(
  field: Extract<HorizontalTableColumnField, { kind: 'dateTime' }>
): string {
  const t = field.placeholder?.trim() ?? ''
  if (t.length > 0) return field.placeholder
  if (field.dateTimeMode === 'time') return '시간을 선택해 주세요'
  return '날짜를 선택해 주세요'
}

/**
 * 캔버스 테이블 셀 전용 — 우측 커스텀 필드는 비번호 고정 문구 유지.
 * 템플릿 관리 화면(`numbered`)은 시안 5767:49321 「1. 항목명을 입력해 주세요」·「1-1. 내용을 입력해 주세요」.
 */
function tableHeaderPlaceholder(colIndex: number, numbered = false) {
  return numbered ? `${colIndex + 1}. 항목명을 입력해 주세요` : '항목명을 입력해 주세요'
}

function tableCellPlaceholder(colIndex: number, rowIndex: number, numbered = false) {
  return numbered
    ? `${colIndex + 1}-${rowIndex + 1}. 내용을 입력해 주세요`
    : '텍스트를 입력해 주세요'
}

/**
 * 지급조서·영수증 사전 동의서 수집·이용 표(1열) — 템플릿 관리(편집기·미리보기) 시안
 * 5767:42072·16046:109928은 「수집 항목」, 회원 작성 팝업 6130:133665·Platform은 시드 「항목」.
 * 저장값은 바꾸지 않고 템플릿 관리 화면 표시만 분기한다.
 */
const PRE_CONSENT_COLLECTION_TABLE_IDS = new Set<string>([
  PAYMENT_STATEMENT_PRE_CONSENT_IDS.p1Collection,
  PAYMENT_STATEMENT_PRE_CONSENT_IDS.p2RrnCollection,
  RECEIPT_PRE_CONSENT_IDS.p1Collection,
])

function resolveTemplateManagementHeaderLabel(
  paragraphId: string,
  colIndex: number,
  header: string,
  isTemplateManagementScreen: boolean
): string {
  if (
    isTemplateManagementScreen &&
    colIndex === 0 &&
    header.trim() === '항목' &&
    PRE_CONSENT_COLLECTION_TABLE_IDS.has(paragraphId)
  ) {
    return '수집 항목'
  }
  return header
}

/** 필드형·비편집: 텍스트형은 기본 안내 문구·셀별 placeholder 조합 */
function fieldNonEditCellPlaceholder(
  field: HorizontalTableColumnField,
  colIdx: number,
  rowIdx: number
): string {
  if (field.kind === 'dateTime') {
    const t = field.placeholder?.trim()
    if (t.length > 0) return field.placeholder
    return dateTimeFieldPlaceholder(field)
  }
  if (field.kind === 'text') {
    const t = field.placeholder?.trim()
    return t.length > 0 && t !== HORIZONTAL_TABLE_INPUT_GUIDANCE_PLACEHOLDER
      ? field.placeholder
      : tableCellPlaceholder(colIdx, rowIdx)
  }
  if (field.kind === 'subjective' || field.kind === 'dropdown') {
    const t = field.placeholder?.trim()
    return t.length > 0 ? field.placeholder : HORIZONTAL_TABLE_INPUT_GUIDANCE_PLACEHOLDER
  }
  return tableCellPlaceholder(colIdx, rowIdx)
}

function HorizontalTableCellText({
  value,
  placeholder,
  variant,
}: {
  value: string
  placeholder: string
  variant: 'header' | 'body'
}) {
  const filled = value.trim().length > 0
  return (
    <span
      className={[
        'form-editor-horizontal-table__cell-text',
        variant === 'header'
          ? 'form-editor-horizontal-table__cell-text--header'
          : 'form-editor-horizontal-table__cell-text--body',
        !filled ? 'form-editor-horizontal-table__cell-text--placeholder' : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {filled ? value : placeholder}
    </span>
  )
}

function isEventFromTableInteractive(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false
  return (
    target.closest(
      [
        '.ant-input',
        '.ant-select',
        '.ant-select-selector',
        '.ant-picker',
        '.ant-picker-input',
        '.ant-checkbox',
        '.ant-checkbox-wrapper',
        '.ant-radio',
        '.ant-radio-wrapper',
        '.cms-field__box',
        '.cms-input',
        '.cms-select',
        '.paragraph-date-picker',
        '.paragraph-date-picker__trigger',
        '.paragraph-input',
        '.text-cell-input',
        'input',
        'textarea',
        'label',
        'button',
      ].join(',')
    ) != null
  )
}

function rehomeForDisplay(
  f: HorizontalTableColumnField,
  cell: HorizontalTableFieldCellValue
): HorizontalTableFieldCellValue {
  if (cell.kind === f.kind) return cell
  return createEmptyFieldCellValue(f)
}

function toDayjs(mode: 'date' | 'time', raw: string): Dayjs | null {
  if (!raw?.trim()) return null
  if (mode === 'date') {
    const d = dayjs(raw, 'YYYY-MM-DD', true)
    return d.isValid() ? d : null
  }
  const d = dayjs(raw, 'HH:mm', true)
  return d.isValid() ? d : null
}

function fromDayjs(mode: 'date' | 'time', d: Dayjs | null): string {
  if (!d || !d.isValid()) return ''
  if (mode === 'date') return d.format('YYYY-MM-DD')
  return d.format('HH:mm')
}

function FieldTableBodyCell({
  field,
  cell,
  rowIdx: _rowIdx,
  colIdx: _colIdx,
  isEditMode,
  ph,
  onFieldChange,
  onSelectBodyRow,
  /** 시스템 설정·텍스트 가로형 형태 — 파란 테두리 `TextCellInput` */
  borderedTextCell = false,
  /** unboxed text — 한 줄·blur 중앙 / focus 좌측 (`TableCellInlineTextInput`) */
  inlineCenteredTextCell = false,
}: {
  field: HorizontalTableColumnField
  cell: HorizontalTableFieldCellValue
  rowIdx: number
  colIdx: number
  isEditMode: boolean
  ph: string
  onFieldChange: (v: HorizontalTableFieldCellValue) => void
  onSelectBodyRow: () => void
  borderedTextCell?: boolean
  inlineCenteredTextCell?: boolean
}) {
  if (!isEditMode) {
    const text = fieldCellValueToPlainText(rehomeForDisplay(field, cell))
    return <HorizontalTableCellText value={text} placeholder={ph} variant="body" />
  }

  if (field.kind === 'text') {
    const textValue = cell.kind === 'text' || cell.kind === 'subjective' ? cell.value : ''
    if (borderedTextCell) {
      return (
        <TextCellInput
          variant="body"
          value={textValue}
          placeholder={ph}
          onChange={value => onFieldChange({ kind: 'text', value })}
          onFocus={onSelectBodyRow}
        />
      )
    }
    if (inlineCenteredTextCell) {
      return (
        <TableCellInlineTextInput
          className="form-editor-horizontal-table__cell-textarea"
          value={textValue}
          placeholder={ph}
          onCommit={next => onFieldChange({ kind: 'text', value: next })}
          onFocus={onSelectBodyRow}
        />
      )
    }
    return (
      <DeferredBorderlessTextArea
        className="form-editor-horizontal-table__cell-textarea"
        value={textValue}
        placeholder={ph}
        onCommit={next => onFieldChange({ kind: 'text', value: next })}
        onFocus={onSelectBodyRow}
      />
    )
  }

  if (field.kind === 'subjective') {
    const essayValue = cell.kind === 'subjective' || cell.kind === 'text' ? cell.value : ''
    return (
      <DeferredCmsInput
        className="form-editor-horizontal-table__field-cms-input"
        title="주관식형"
        inputSize="small"
        width="100%"
        allowClear={false}
        value={essayValue}
        placeholder={ph}
        maxLength={SHORT_ESSAY_MAX_LENGTH}
        onCommit={next => onFieldChange({ kind: 'subjective', value: next })}
        onFocus={onSelectBodyRow}
      />
    )
  }

  if (field.kind === 'dateTime' && field.dateTimeMode === 'time') {
    return (
      <CmsTimePicker
        key={`ht-dt-${field.dateTimeMode}-c${_colIdx}-r${_rowIdx}`}
        className="form-editor-horizontal-table__field-box form-editor-horizontal-table__field-box--picker"
        pickerClassName="form-editor-horizontal-table__field-time"
        inputSize="small"
        width="100%"
        needConfirm={false}
        styles={horizontalTablePickerPopupStyles}
        getPopupContainer={horizontalTableFieldPopupContainer}
        value={toDayjs('time', cell.kind === 'dateTime' ? cell.value : '')}
        onChange={d => onFieldChange({ kind: 'dateTime', value: fromDayjs('time', d) })}
        onFocus={onSelectBodyRow}
        format="HH:mm"
        minuteStep={5}
        placeholder={ph}
      />
    )
  }

  if (field.kind === 'dateTime') {
    return (
      <ParagraphDatePicker
        key={`ht-dt-${field.dateTimeMode}-c${_colIdx}-r${_rowIdx}`}
        mode="single"
        presetMode="date"
        customizable={false}
        inputSize="small"
        width="100%"
        className="form-editor-horizontal-table__field-paragraph-date"
        value={toDayjs('date', cell.kind === 'dateTime' ? cell.value : '')}
        onChange={d => onFieldChange({ kind: 'dateTime', value: fromDayjs('date', d) })}
        onOpenChange={open => {
          if (open) onSelectBodyRow()
        }}
        placeholder={ph}
        suppressAutoTodayWhenEmpty
      />
    )
  }

  if (field.kind === 'dropdown') {
    return (
      <CmsSelect
        className="form-editor-horizontal-table__field-cms-select"
        inputSize="small"
        width="100%"
        withAllOption={false}
        allowClear={false}
        value={cell.kind === 'dropdown' && cell.value ? cell.value : undefined}
        options={field.options.map(o => ({ value: o, label: o }))}
        placeholder={ph}
        onChange={v => onFieldChange({ kind: 'dropdown', value: (v as string) ?? '' })}
        onFocus={onSelectBodyRow}
        getPopupContainer={horizontalTableFieldPopupContainer}
      />
    )
  }

  if (field.kind === 'single') {
    return (
      <CmsRadio.Group
        size="medium"
        className="form-editor-horizontal-table__field-radios"
        value={cell.kind === 'single' ? cell.value : undefined}
        onChange={(e: RadioChangeEvent) => onFieldChange({ kind: 'single', value: e.target.value })}
        onFocus={onSelectBodyRow}
      >
        {field.options.map((o, i) => (
          <CmsRadio key={i} size="medium" value={o}>
            {o}
          </CmsRadio>
        ))}
      </CmsRadio.Group>
    )
  }

  if (field.kind === 'multiple') {
    const checked = cell.kind === 'multiple' ? cell.values : []
    return (
      <div
        className="form-editor-horizontal-table__field-checks"
        onKeyDown={e => {
          if (e.key === 'Enter' || e.key === ' ') e.stopPropagation()
        }}
      >
        {field.options.map((o, i) => (
          <CmsCheckbox
            key={i}
            checkboxSize="medium"
            className="form-editor-horizontal-table__field-check-label"
            checked={checked.includes(o)}
            onChange={e => {
              const s = new Set(checked)
              if (e.target.checked) s.add(o)
              else s.delete(o)
              onFieldChange({ kind: 'multiple', values: [...s] })
            }}
            onFocus={onSelectBodyRow}
          >
            {o}
          </CmsCheckbox>
        ))}
      </div>
    )
  }

  return null
}

export function HorizontalTableParagraphBody({
  paragraph,
  onChange,
  isEditMode,
  /** false: 구조 잠금·작성 모드 등 — 격자 클릭·행 선택·셀 포커스·편집 비활성 */
  tableCanvasInteractive = true,
  /** 구조 잠금 partial — 본문 열 중 수정 불가(보유기간 등) */
  lockedBodyColumnIndexes,
  /** true — 잠긴 열 외 본문을 테두리 없는 셀 인풋으로 (공통 field 가로표) */
  unboxedEditableBodyCell = false,
  /** true — th(열 제목)는 항상 고정 텍스트(Figma fill·추가 등록). 편집 인풋·파란 테두리 금지 */
  lockColumnHeaders = false,
  /** 구조 잠금 partial — 개인정보 하단 안내도 ParagraphInput으로 수정 */
  allowDisclaimerBottomTextEdit = false,
  preserveDisclaimerBottomTextLayout = false,
  /** 구조 잠금 작성 중에도 하단 동의 라디오만 조작 가능 */
  bottomConsentPreviewInAuthoring = false,
  /** 프로그램 등록 — disabled 스킨 없이 미선택·입력 불가 */
  bottomConsentDisplayOnly = false,
  /** 동의서 작성(fill) — bottomConsent 미선택 시 agree 폴백 금지 */
  consentFillMode = false,
  /** 「동의서 보기」A4 문서 — 하단 동의 라디오 disabled 스킨 */
  documentReadOnlyView = false,
  tableRowSelection: controlledSelection,
  onTableRowSelectionChange,
  paymentStatementBasicInfoValues,
  paymentStatementBasicInfoOnlyPaymentPurposeLocked,
  paymentStatementBasicInfoHideResidentNumberRow,
  lectureFeeCalculationValues,
  paymentStatementCalculationLines,
  paymentStatementDisplayMode,
  agreementNoticeIdTypeInteractive = false,
  programRegistration,
  ujatProgramRegistration,
  ujatProgramRegistrationBasicInfoForm,
  ujatProgramRegistrationBasicInfoOverlayFree,
  ujatProgramRegistrationEducationScheduleForm,
  programApplicationFormInstitution,
  programApplicationFormEconomyInstitution,
  programApplicationFormTrainedTeachersInstitution,
  programApplicationFormGeminiInstitution,
  programApplicationFormGeminiInstructor,
  ujatProgramApplicationFormInstitution,
  ujatPreferredEducationScheduleTypedDetail,
  ujatProgramApplicationFormVolunteer,
  ujatProgramApplicationGradeInfo,
  ujatProgramApplicationGradeClassTime,
  applicantRecruitFormInstitution,
  showInstitutionApplicationLimits,
  applicantRecruitInstitutionLayoutVariant,
  applicantRecruitInstitutionDefaults,
  applicantRecruitInstitutionRecruitLimitVisibility,
  applicantRecruitInstitutionTemplateAuthoringMode,
  economyRecruitFormInstitution,
  trainedTeachersRecruitFormInstitution,
  ujatRecruitFormInstitution,
  applicantRecruitFormIndividual,
  recruitFormInstructor,
  recruitFormVolunteer,
  geminiRecruitForm,
  ujatRecruitFormVolunteer,
  ujatRecruitParagraphProps,
  programApplicationFormInstructor,
  programApplicationFormVolunteer,
  programApplicationFormIndividual,
  programLinkedInstitutionApplicationForm,
  registrationWizardValidation,
  paragraphInteractionMode = 'authoring',
}: {
  paragraph: HorizontalTableParagraph
  onChange: (next: HorizontalTableParagraph) => void
  isEditMode: boolean
  tableCanvasInteractive?: boolean
  lockedBodyColumnIndexes?: ReadonlySet<number>
  unboxedEditableBodyCell?: boolean
  lockColumnHeaders?: boolean
  allowDisclaimerBottomTextEdit?: boolean
  /** 신청 정보에서 기존 편집 가능 안내 문구의 view/edit 높이만 일치시킨다. */
  preserveDisclaimerBottomTextLayout?: boolean
  bottomConsentPreviewInAuthoring?: boolean
  /** 프로그램 등록 — disabled 스킨 없이 미선택·입력 불가 */
  bottomConsentDisplayOnly?: boolean
  /** 동의서 작성(fill) — bottomConsent 미선택 시 agree 폴백 금지 */
  consentFillMode?: boolean
  /** 「동의서 보기」A4 문서 — 하단 동의 라디오 disabled 스킨(시안 동의 양식 미리보기) */
  documentReadOnlyView?: boolean
  /** 있으면 상위(우측 패널)와 행 선택 동기화 */
  tableRowSelection?: HorizontalTableRowSelection | null
  onTableRowSelectionChange?: (next: HorizontalTableRowSelection | null) => void
  paymentStatementBasicInfoValues?: Partial<PaymentStatementBasicInfoAutofillValues>
  paymentStatementBasicInfoOnlyPaymentPurposeLocked?: boolean
  /** 영수증 정산 신청서 — 기본 정보에서 주민등록번호 행만 숨김 */
  paymentStatementBasicInfoHideResidentNumberRow?: boolean
  lectureFeeCalculationValues?: Partial<LectureFeeCalculationAutofillValues>
  paymentStatementCalculationLines?: PaymentStatementCalculationLinesViewModel
  paymentStatementDisplayMode?: PaymentStatementIssuanceParagraphDisplayMode
  /** 행정정보 공동이용 fill — 표 셀은 잠그고 식별번호 입력만 허용 */
  agreementNoticeIdTypeInteractive?: boolean
  programRegistration?: ProgramRegistrationParagraphBodyOptions
  ujatProgramRegistration?: boolean
  /** UJAT 등록 Wizard 공통정보 RHF — Overlay Store를 거치지 않는 입력 정본 */
  ujatProgramRegistrationBasicInfoForm?: UseFormReturn<ProgramDetailEditFormValues>
  /** true이면 UJAT 공통정보 단락이 Legacy Overlay hook을 호출하지 않는다. */
  ujatProgramRegistrationBasicInfoOverlayFree?: boolean
  /** UJAT H1/H2 교육 일정 Typed RHF 정본 */
  ujatProgramRegistrationEducationScheduleForm?: UseFormReturn<UjatTypedDetail>
  /** 프로그램 참여자 신청 폼 (학교) 시드 단락 — `DetailInfoForm` 본문 */
  programApplicationFormInstitution?: boolean
  /** 프로그램 상세·등록 위저드 연동 — 기관 신청 폼 자동 반영 UI 노출 */
  programLinkedInstitutionApplicationForm?: boolean
  /** 1사1교 프로그램 참여자 신청 폼 시드 단락 — `DetailInfoForm` 본문 */
  programApplicationFormEconomyInstitution?: boolean | EconomyProgramApplicationParagraphBodyOptions
  /** 교육받은 교사 프로그램 참여자 신청 폼 시드 단락 — `DetailInfoForm` 본문 */
  programApplicationFormTrainedTeachersInstitution?: boolean
  /** Gemini 찾아가는 연수 참여 기관 신청 폼 시드 단락 — 전용 본문 */
  programApplicationFormGeminiInstitution?: boolean
  /** Gemini 찾아가는 연수 강사 신청 폼 시드 단락 — 전용 본문 */
  programApplicationFormGeminiInstructor?:
    | boolean
    | GeminiVisitingTrainingApplicationFormInstructorBodyOptions
  /** UJAT 프로그램 학교 신청 폼 시드 단락 — `DetailInfoForm` 본문 */
  ujatProgramApplicationFormInstitution?: boolean
  ujatPreferredEducationScheduleTypedDetail?: UjatTypedDetail | null
  /** UJAT 프로그램 봉사자 신청 폼 시드 단락 — `DetailInfoForm` 본문 */
  ujatProgramApplicationFormVolunteer?: UjatProgramApplicationVolunteerBodyOptions
  ujatProgramApplicationGradeInfo?: UjatProgramApplicationGradeInfoParagraphOptions
  ujatProgramApplicationGradeClassTime?: UjatProgramApplicationGradeClassTimeParagraphOptions
  /** 프로그램 참여자 모집 폼 (학교) 시드 단락 — `DetailInfoForm` 본문 */
  applicantRecruitFormInstitution?: boolean
  showInstitutionApplicationLimits?: boolean
  applicantRecruitInstitutionLayoutVariant?: import('@/features/template/ui/form-set/recruit-form/institution/paragraph-body').ApplicantRecruitFormInstitutionParagraphBodyOptions['layoutVariant']
  applicantRecruitInstitutionDefaults?: import('@/features/template/ui/form-set/recruit-form/institution/paragraph-body').ApplicantRecruitFormInstitutionParagraphBodyOptions['defaults']
  applicantRecruitInstitutionRecruitLimitVisibility?: import('@/features/template/ui/form-set/recruit-form/institution/paragraph-body').ApplicantRecruitFormInstitutionParagraphBodyOptions['recruitLimitVisibility']
  applicantRecruitInstitutionTemplateAuthoringMode?: boolean
  /** 1사1교_참여 기관 모집 폼 시드 단락 — `DetailInfoForm` 본문 */
  economyRecruitFormInstitution?: boolean
  /** 교육받은 교사_참여 기관 모집 폼 시드 단락 — `DetailInfoForm` 본문 */
  trainedTeachersRecruitFormInstitution?: boolean
  /** UJAT 프로그램 학교 모집 폼 시드 단락 — `DetailInfoForm` 본문 */
  ujatRecruitFormInstitution?: boolean
  /** 프로그램 참여자 모집 폼 (개인) 시드 단락 — `DetailInfoForm` 본문 */
  applicantRecruitFormIndividual?: boolean
  /** 프로그램 강사 모집 폼 시드 단락 — `DetailInfoForm` 본문 */
  recruitFormInstructor?: boolean
  /** 프로그램 봉사자 모집 폼 시드 단락 — `DetailInfoForm` 본문 */
  recruitFormVolunteer?: boolean
  /** Gemini 찾아가는 연수 모집 폼 시드 단락 — `DetailInfoForm` 본문 */
  geminiRecruitForm?: boolean
  /** UJAT 프로그램 봉사자 모집 폼 시드 단락 — `DetailInfoForm` 본문 */
  ujatRecruitFormVolunteer?: boolean
  ujatRecruitParagraphProps?: import('@/features/program/ujat/ui/detail-modal/info/ujat-recruit-paragraph-props').UjatRecruitParagraphProps
  programApplicationFormInstructor?: ProgramApplicationFormInstructorBodyOptions
  programApplicationFormVolunteer?: ProgramApplicationFormVolunteerBodyOptions
  /** 프로그램 참여자 신청 폼 (개인) 시드 단락 — `DetailInfoForm` 본문 */
  programApplicationFormIndividual?: boolean
  registrationWizardValidation?: import('@/features/template/ui/paragraph/renderers/render-form-paragraph-body').RegistrationWizardValidationHighlightOptions
  paragraphInteractionMode?: ParagraphBodyInteractionMode
}) {
  const p = useMemo(() => normalizeHorizontalTableParagraph(paragraph), [paragraph])
  const hideSelectionChrome = useHideParagraphSelectionChrome()
  const registrationApplicationLayout = useRegistrationApplicationParagraphLayout()
  /** 템플릿 관리 — 텍스트형 표 빈 칸 안내 번호 표기(시안) */
  const numberedCanvasPlaceholders = useIsTemplateManagementScreen()

  const [internalSelection, setInternalSelection] = useState<HorizontalTableRowSelection | null>(
    null
  )
  type HorizontalTextEditTarget =
    | { area: 'header'; col: number }
    | { area: 'body'; row: number; col: number }
  const [textEditCell, setTextEditCell] = useState<HorizontalTextEditTarget | null>(null)
  const isTextCellEditing = (target: HorizontalTextEditTarget) => {
    if (!textEditCell) return false
    if (target.area === 'header') {
      return textEditCell.area === 'header' && textEditCell.col === target.col
    }
    return (
      textEditCell.area === 'body' &&
      textEditCell.row === target.row &&
      textEditCell.col === target.col
    )
  }
  const deactivateTextCellOnBlur = (e: React.FocusEvent<HTMLElement>) => {
    const related = e.relatedTarget
    if (
      related instanceof HTMLElement &&
      related.closest('.text-cell-input')
    ) {
      return
    }
    setTextEditCell(null)
  }
  const isControlled = onTableRowSelectionChange != null
  const selection = isControlled ? (controlledSelection ?? null) : internalSelection
  const setSelection = (next: HorizontalTableRowSelection | null) => {
    if (isControlled) onTableRowSelectionChange(next)
    else setInternalSelection(next)
  }

  const layout = useMemo(() => {
    const colCount = Math.max(1, p.columnHeaders.length)
    const headers = p.columnHeaders.slice(0, colCount)
    while (headers.length < colCount) headers.push('')
    const rows = p.dataRows.map(r => {
      const row = [...r]
      while (row.length < colCount) row.push('')
      return row.slice(0, colCount)
    })
    if (rows.length === 0) {
      rows.push(Array.from({ length: colCount }, () => ''))
    }
    /** 필드형: `fieldDataRows`가 더 길면 행 수에 맞춤(시드 2행이 dataRows 1행으로 잘리는 문제 방지) */
    if (p.tableFlavor === 'field') {
      const fieldRowCount = Math.max(1, p.fieldDataRows?.length ?? 0)
      while (rows.length < fieldRowCount) {
        rows.push(Array.from({ length: colCount }, () => ''))
      }
    }
    return { colCount, headers, rows }
  }, [p.columnHeaders, p.dataRows, p.tableFlavor, p.fieldDataRows])

  const activeSelection = useMemo((): HorizontalTableRowSelection | null => {
    if (selection == null) return null
    if (selection.area === 'header') return selection
    if (selection.row < 0 || selection.row >= layout.rows.length) return null
    return selection
  }, [selection, layout.rows.length])

  const programRegistrationBody = renderProgramRegistrationParagraphBody(p, programRegistration)
  if (programRegistrationBody != null) return programRegistrationBody

  const ujatProgramRegistrationBody = renderUjatProgramRegistrationParagraphBody(
    p,
    ujatProgramRegistration,
    {
      ujatProgramRegistrationBasicInfoForm,
      ujatProgramRegistrationBasicInfoOverlayFree,
      ujatProgramRegistrationEducationScheduleForm,
    }
  )
  if (ujatProgramRegistrationBody != null) return ujatProgramRegistrationBody

  const applicantRecruitFormIndividualBody = renderApplicantRecruitFormIndividualParagraphBody(
    p,
    applicantRecruitFormIndividual
  )
  if (applicantRecruitFormIndividualBody != null) return applicantRecruitFormIndividualBody

  const applicantRecruitFormInstitutionBody = renderApplicantRecruitFormInstitutionParagraphBody(
    p,
    applicantRecruitFormInstitution,
    {
      showInstitutionApplicationLimits,
      isTemplateAuthoringMode: applicantRecruitInstitutionTemplateAuthoringMode === true,
      recruitLimitVisibility: applicantRecruitInstitutionRecruitLimitVisibility,
      layoutVariant: applicantRecruitInstitutionLayoutVariant,
      defaults: applicantRecruitInstitutionDefaults,
    }
  )
  if (applicantRecruitFormInstitutionBody != null) return applicantRecruitFormInstitutionBody

  const economyRecruitFormInstitutionBody = renderEconomyRecruitFormInstitutionParagraphBody(
    p,
    economyRecruitFormInstitution
  )
  if (economyRecruitFormInstitutionBody != null) return economyRecruitFormInstitutionBody

  const trainedTeachersRecruitFormInstitutionBody =
    renderTrainedTeachersRecruitFormInstitutionParagraphBody(
      p,
      trainedTeachersRecruitFormInstitution
    )
  if (trainedTeachersRecruitFormInstitutionBody != null)
    return trainedTeachersRecruitFormInstitutionBody

  const geminiRecruitFormBody = renderGeminiRecruitFormParagraphBody(p, geminiRecruitForm)
  if (geminiRecruitFormBody != null) return geminiRecruitFormBody

  const ujatRecruitFormInstitutionBody = renderUjatRecruitFormInstitutionParagraphBody(
    p,
    ujatRecruitFormInstitution,
    ujatRecruitParagraphProps
  )
  if (ujatRecruitFormInstitutionBody != null) return ujatRecruitFormInstitutionBody

  const recruitFormInstructorBody = renderRecruitFormInstructorParagraphBody(
    p,
    recruitFormInstructor
  )
  if (recruitFormInstructorBody != null) return recruitFormInstructorBody

  const recruitFormVolunteerBody = renderRecruitFormVolunteerParagraphBody(
    p,
    recruitFormVolunteer,
    programApplicationFormVolunteer
  )
  if (recruitFormVolunteerBody != null) return recruitFormVolunteerBody

  const ujatRecruitFormVolunteerBody = renderUjatRecruitFormVolunteerParagraphBody(
    p,
    ujatRecruitFormVolunteer,
    {
      ...ujatRecruitParagraphProps,
      exceptionScheduleCount: programApplicationFormVolunteer?.exceptionScheduleCount ?? 0,
    },
    programApplicationFormVolunteer?.enabled
      ? {
          commonScheduleSeed: programApplicationFormVolunteer.commonScheduleSeed,
          onCommonExclusionChange: programApplicationFormVolunteer.onCommonExclusionChange,
          freezeUnavailableCalendar: programApplicationFormVolunteer.freezeUnavailableCalendar,
          onExceptionScheduleCountChange:
            programApplicationFormVolunteer.onExceptionScheduleCountChange,
        }
      : undefined
  )
  if (ujatRecruitFormVolunteerBody != null) return ujatRecruitFormVolunteerBody

  const programApplicationFormGeminiInstitutionBody =
    renderGeminiVisitingTrainingApplicationFormInstitutionParagraphBody(
      p,
      programApplicationFormGeminiInstitution
    )
  if (programApplicationFormGeminiInstitutionBody != null)
    return programApplicationFormGeminiInstitutionBody

  const programApplicationFormGeminiInstructorBody =
    renderGeminiVisitingTrainingApplicationFormInstructorParagraphBody(
      p,
      programApplicationFormGeminiInstructor === true
        ? {
            enabled: true,
            isTemplateAuthoringMode:
              paragraphInteractionMode === 'authoring' &&
              programLinkedInstitutionApplicationForm !== true,
            readOnlyPreview: isFormPreviewReadonlyMode(paragraphInteractionMode),
          }
        : programApplicationFormGeminiInstructor === false
          ? undefined
          : programApplicationFormGeminiInstructor
    )
  if (programApplicationFormGeminiInstructorBody != null)
    return programApplicationFormGeminiInstructorBody

  const programApplicationFormInstitutionBody =
    renderProgramApplicationFormInstitutionParagraphBody(
      p,
      programApplicationFormInstitution
        ? {
            enabled: programApplicationFormInstitution,
            readOnlyPreview: isFormPreviewReadonlyMode(paragraphInteractionMode),
            isTemplateAuthoringMode:
              paragraphInteractionMode === 'authoring' &&
              programLinkedInstitutionApplicationForm !== true,
            choiceDisplayOnly: bottomConsentDisplayOnly,
            paragraph: p,
            onParagraphChange: next => onChange(next),
          }
        : undefined
    )
  if (programApplicationFormInstitutionBody != null) return programApplicationFormInstitutionBody

  const economyProgramApplicationBody = renderEconomyProgramApplicationParagraphBody(
    p,
    programApplicationFormEconomyInstitution === true
      ? {
          enabled: true,
          isTemplateAuthoringMode:
            paragraphInteractionMode === 'authoring' &&
            programLinkedInstitutionApplicationForm !== true,
          choiceDisplayOnly: bottomConsentDisplayOnly,
        }
      : programApplicationFormEconomyInstitution === false ||
          programApplicationFormEconomyInstitution == null
        ? undefined
        : {
            ...programApplicationFormEconomyInstitution,
            choiceDisplayOnly:
              programApplicationFormEconomyInstitution.choiceDisplayOnly === true ||
              bottomConsentDisplayOnly,
          },
    paragraphInteractionMode === 'authoring' &&
      programLinkedInstitutionApplicationForm !== true
  )
  if (economyProgramApplicationBody != null) return economyProgramApplicationBody

  const trainedTeachersProgramApplicationBody =
    renderTrainedTeachersProgramApplicationParagraphBody(
      p,
      programApplicationFormTrainedTeachersInstitution,
      paragraphInteractionMode === 'authoring' &&
        programLinkedInstitutionApplicationForm !== true,
      isFormPreviewReadonlyMode(paragraphInteractionMode)
    )
  if (trainedTeachersProgramApplicationBody != null)
    return trainedTeachersProgramApplicationBody

  const ujatProgramApplicationFormInstitutionBody =
    renderUjatProgramApplicationFormInstitutionParagraphBody(
      p,
      ujatProgramApplicationFormInstitution,
      ujatProgramApplicationGradeInfo,
      ujatProgramApplicationGradeClassTime,
      paragraphInteractionMode,
      programLinkedInstitutionApplicationForm === true,
      bottomConsentDisplayOnly,
      ujatPreferredEducationScheduleTypedDetail
    )
  if (ujatProgramApplicationFormInstitutionBody != null)
    return ujatProgramApplicationFormInstitutionBody

  const ujatProgramApplicationFormVolunteerBody =
    renderUjatProgramApplicationFormVolunteerParagraphBody(p, ujatProgramApplicationFormVolunteer)
  if (ujatProgramApplicationFormVolunteerBody != null)
    return ujatProgramApplicationFormVolunteerBody

  const programApplicationFormInstructorBody = renderProgramApplicationFormInstructorParagraphBody(
    p,
    programApplicationFormInstructor
  )
  if (programApplicationFormInstructorBody != null) return programApplicationFormInstructorBody

  const programApplicationFormVolunteerBody = renderProgramApplicationFormVolunteerParagraphBody(
    p,
    programApplicationFormVolunteer
  )
  if (programApplicationFormVolunteerBody != null) return programApplicationFormVolunteerBody

  const programApplicationFormIndividualBody = renderProgramApplicationFormIndividualParagraphBody(
    p,
    programApplicationFormIndividual
  )
  if (programApplicationFormIndividualBody != null) return programApplicationFormIndividualBody

  const paymentStatementBody = renderPaymentStatementIssuanceParagraphBody({
    paragraph: p,
    values: {
      basicInfo: paymentStatementBasicInfoValues,
      lectureFeeCalculation: lectureFeeCalculationValues,
      calculationLines: paymentStatementCalculationLines,
    },
    displayMode: paymentStatementDisplayMode,
    onlyPaymentPurposeLocked: paymentStatementBasicInfoOnlyPaymentPurposeLocked,
    hideResidentNumberRow: paymentStatementBasicInfoHideResidentNumberRow,
  })
  if (paymentStatementBody != null) return paymentStatementBody

  const { colCount, headers, rows } = layout

  const isHeaderRowSelected = () => activeSelection?.area === 'header'

  const isBodyRowSelected = (rowIdx: number) =>
    activeSelection?.area === 'body' && activeSelection.row === rowIdx

  const toggleHeaderRow = () => {
    if (!canvasInteractive) return
    setSelection(activeSelection?.area === 'header' ? null : { area: 'header' })
  }

  const toggleBodyCellSelection = (rowIdx: number, colIdx: number) => {
    if (!canvasInteractive) return
    if (activeSelection?.area === 'body' && activeSelection.row === rowIdx) {
      const curCol = Math.min(Math.max(activeSelection.col ?? 0, 0), colCount - 1)
      if (curCol === colIdx) {
        setSelection(null)
        return
      }
    }
    setSelection({ area: 'body', row: rowIdx, col: colIdx })
  }

  /** 텍스트형 — 1클릭: 행(헤더/바디) 민트 선택, 2클릭: 해당 셀 인라인 편집 */
  const activateTextTableHeaderCell = (colIdx: number) => {
    if (!canvasInteractive) return
    const target = { area: 'header' as const, col: colIdx }
    if (isTextCellEditing(target)) return
    if (!isHeaderRowSelected()) {
      setTextEditCell(null)
      setSelection({ area: 'header' })
      return
    }
    setTextEditCell(target)
  }

  const activateFieldTableHeaderCell = (colIdx: number) => {
    if (!canvasInteractive) return
    const target = { area: 'header' as const, col: colIdx }
    if (isTextCellEditing(target)) return
    if (!isHeaderRowSelected()) setSelection({ area: 'header' })
    setTextEditCell(target)
  }

  const activateTextTableBodyCell = (rowIdx: number, colIdx: number) => {
    if (!canvasInteractive) return
    const target = { area: 'body' as const, row: rowIdx, col: colIdx }
    if (isTextCellEditing(target)) return
    const isSameCell =
      activeSelection?.area === 'body' &&
      activeSelection.row === rowIdx &&
      (activeSelection.col ?? 0) === colIdx
    if (!isSameCell) {
      setTextEditCell(null)
      setSelection(target)
      return
    }
    setTextEditCell(target)
  }

  const focusBodyCell = (rowIdx: number, colIdx: number) => {
    if (!canvasInteractive) return
    setSelection({ area: 'body', row: rowIdx, col: colIdx })
  }

  const setHeaderValue = (col: number, value: string) => {
    const next = [...p.columnHeaders]
    while (next.length < colCount) next.push('')
    const slice = next.slice(0, colCount)
    slice[col] = value
    onChange({ ...p, columnHeaders: slice })
  }

  const setTextCellValue = (rowIdx: number, colIdx: number, value: string) => {
    const nextRows = p.dataRows.map(r => [...r])
    const row = [...(nextRows[rowIdx] ?? [])]
    while (row.length <= colIdx) row.push('')
    row[colIdx] = value
    nextRows[rowIdx] = row
    onChange({ ...p, dataRows: nextRows })
  }

  const isField = p.tableFlavor === 'field'
  const isTextTable = !isField
  const canvasInteractive = tableCanvasInteractive
  const isPersonalInfoConsentTableSpec =
    PERSONAL_INFO_HORIZONTAL_TABLE_DISCLAIMER_PARAGRAPH_IDS.has(p.id)
  /** Figma fill·추가 등록 — th는 table/h54 고정 라벨(편집 셸 아님) */
  const shouldLockColumnHeaders =
    lockColumnHeaders ||
    (isPersonalInfoConsentTableSpec && !canvasInteractive)
  /** 셀·하단 동의 입력은 `isEditMode`, 격자 행 선택·민트 강조는 `canvasInteractive`로 분리 */
  const effectiveEditMode = isEditMode
  /** partial 잠금: 헤더(열 제목)는 고정, 본문만 열 단위로 열림 */
  const headerEditMode =
    effectiveEditMode &&
    lockedBodyColumnIndexes == null &&
    !shouldLockColumnHeaders
  const isBodyColumnEditable = (colIdx: number) =>
    effectiveEditMode && !(lockedBodyColumnIndexes?.has(colIdx) ?? false)
  /** 시스템 설정 단락 — 텍스트 가로형과 동일한 파란 테두리 셀 인풋 */
  const useSystemSettingsTextCellInput =
    lockedBodyColumnIndexes != null && !unboxedEditableBodyCell
  /** 시스템 설정 partial — 행 선택 없이 클릭한 셀만 테두리 인풋 활성화 (text·구시드 subjective 포함) */
  const activateSystemSettingsBodyCell = (rowIdx: number, colIdx: number) => {
    if (!useSystemSettingsTextCellInput || !isBodyColumnEditable(colIdx)) return
    const field = getEffectiveHorizontalCellField(p, rowIdx, colIdx)
    if (field.kind !== 'text' && field.kind !== 'subjective') return
    const target = { area: 'body' as const, row: rowIdx, col: colIdx }
    if (isTextCellEditing(target)) return
    setTextEditCell(target)
  }
  const bottomConsentInteractive = effectiveEditMode || bottomConsentPreviewInAuthoring
  const bottomTextEditable =
    (canvasInteractive || allowDisclaimerBottomTextEdit) &&
    (allowDisclaimerBottomTextEdit ||
      !PERSONAL_INFO_HORIZONTAL_TABLE_DISCLAIMER_PARAGRAPH_IDS.has(p.id))

  const stableDisclaimerLayout =
    registrationApplicationLayout &&
    preserveDisclaimerBottomTextLayout &&
    paragraphInteractionMode === 'authoring' &&
    !documentReadOnlyView &&
    !consentFillMode

  const isAgreementNoticeTable = p.id === 'agreement-notice-table'
  /**
   * 템플릿 관리 작성 — 행정정보 식별번호는 시안 5767:41434대로 「주민등록번호」 선택 표시 + 단일 입력칸 미리보기.
   * 사용자 결정 2026-11-15: 11/13 「미선택 표시」를 뒤집어 선택 표시로 바꾼다(하단 동의 라디오 미선택 규칙과 별개).
   */
  const agreementNoticeIdTypeTemplatePreview =
    isAgreementNoticeTable &&
    numberedCanvasPlaceholders &&
    paragraphInteractionMode === 'authoring' &&
    paymentStatementDisplayMode !== 'document'
  const isAgreementPortraitTable =
    p.id === 'agreement-portrait-personal-consent-table' ||
    p.id === 'agreement-portrait-delegated-consent-table' ||
    p.id === 'agreement-portrait-usage-table'
  const isPaymentStatementPreConsentP1 = p.id === PAYMENT_STATEMENT_PRE_CONSENT_IDS.p1Collection
  const isPaymentStatementPreConsentP2 = p.id === PAYMENT_STATEMENT_PRE_CONSENT_IDS.p2RrnCollection
  const isPaymentStatementPreConsentThirdPartyTable =
    p.id === PAYMENT_STATEMENT_PRE_CONSENT_IDS.p3ThirdParty ||
    p.id === PAYMENT_STATEMENT_PRE_CONSENT_IDS.p4RrnThirdParty
  const suppressPlaceholderText =
    isAgreementNoticeTable ||
    isAgreementPortraitTable ||
    isPaymentStatementPreConsentP1 ||
    isPaymentStatementPreConsentP2 ||
    isPaymentStatementPreConsentThirdPartyTable

  return (
    <div
      className={[
        'form-editor-body',
        'form-editor-horizontal-table-wrap',
        canvasInteractive ? 'form-editor-horizontal-table-wrap--canvas-interactive' : '',
        isTextTable && effectiveEditMode
          ? 'form-editor-horizontal-table-wrap--text-canvas-edit'
          : '',
        useSystemSettingsTextCellInput && effectiveEditMode
          ? 'form-editor-horizontal-table-wrap--system-settings-text-edit'
          : '',
        isPaymentStatementPreConsentP1
          ? 'form-editor-horizontal-table-wrap--payment-pre-consent-p1'
          : '',
        isPaymentStatementPreConsentP2
          ? 'form-editor-horizontal-table-wrap--payment-pre-consent-p2'
          : '',
        isPaymentStatementPreConsentThirdPartyTable
          ? 'form-editor-horizontal-table-wrap--payment-pre-consent-third-party'
          : '',
        isPersonalInfoConsentTableSpec
          ? 'form-editor-horizontal-table-wrap--personal-info-consent-spec'
          : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="form-editor-horizontal-table" role="grid" aria-readonly={!effectiveEditMode}>
        <div
          className={[
            'form-editor-horizontal-table__row',
            'form-editor-horizontal-table__row--header',
            canvasInteractive && !hideSelectionChrome && isHeaderRowSelected()
              ? 'form-editor-horizontal-table__row--selected'
              : '',
          ]
            .filter(Boolean)
            .join(' ')}
          role="row"
          aria-selected={canvasInteractive && isHeaderRowSelected()}
        >
          {headers.map((h, i) => {
            const ph = suppressPlaceholderText
              ? ''
              : tableHeaderPlaceholder(i, numberedCanvasPlaceholders)
            const shownHeader = resolveTemplateManagementHeaderLabel(
              p.id,
              i,
              h ?? '',
              numberedCanvasPlaceholders
            )
            return (
              <div
                key={`h-${i}`}
                className="form-editor-horizontal-table__th"
                role="columnheader"
                onClick={
                  canvasInteractive
                    ? e => {
                        if (isEventFromTableInteractive(e.target)) return
                        if (isTextTable) {
                          activateTextTableHeaderCell(i)
                        } else if (headerEditMode) {
                          activateFieldTableHeaderCell(i)
                        } else {
                          toggleHeaderRow()
                        }
                      }
                    : undefined
                }
              >
                {headerEditMode ? (
                  isTextTable || canvasInteractive ? (
                    isTextCellEditing({ area: 'header', col: i }) ? (
                      <TextCellInput
                        variant="header"
                        autoFocus
                        value={h ?? ''}
                        placeholder={ph}
                        onChange={value => setHeaderValue(i, value)}
                        onBlur={deactivateTextCellOnBlur}
                      />
                    ) : (
                      <div className="form-editor-horizontal-table__cell-text-hit">
                        <HorizontalTableCellText
                          value={shownHeader}
                          placeholder={ph}
                          variant="header"
                        />
                      </div>
                    )
                  ) : (
                    <div
                      className={[
                        'form-editor-horizontal-table__cell-input-shell',
                        'form-editor-horizontal-table__cell-input-shell--header',
                      ].join(' ')}
                    >
                      <TextCellInput
                        variant="header"
                        value={h ?? ''}
                        placeholder={ph}
                        onChange={value => setHeaderValue(i, value)}
                        onFocus={() => {
                          if (canvasInteractive) {
                            setSelection({ area: 'header' })
                          }
                        }}
                      />
                    </div>
                  )
                ) : (
                  <HorizontalTableCellText value={shownHeader} placeholder={ph} variant="header" />
                )}
              </div>
            )
          })}
        </div>
        {rows.map((cells, rowIdx) => (
          <div
            key={`r-${rowIdx}`}
            className={[
              'form-editor-horizontal-table__row',
              canvasInteractive && !hideSelectionChrome && isBodyRowSelected(rowIdx)
                ? 'form-editor-horizontal-table__row--selected'
                : '',
            ]
              .filter(Boolean)
              .join(' ')}
            role="row"
            aria-selected={canvasInteractive && isBodyRowSelected(rowIdx)}
          >
            {Array.from({ length: colCount }, (_, colIdx) => {
              const bodyColumnEditable = isBodyColumnEditable(colIdx)
              if (!isField) {
                const cell = cells[colIdx] ?? ''
                const ph = suppressPlaceholderText
                  ? ''
                  : tableCellPlaceholder(colIdx, rowIdx, numberedCanvasPlaceholders)
                return (
                  <div
                    key={`c-${rowIdx}-${colIdx}`}
                    className="form-editor-horizontal-table__td"
                    role="gridcell"
                    aria-selected={false}
                    onClick={
                      canvasInteractive
                        ? e => {
                            if (isEventFromTableInteractive(e.target)) return
                            if (isTextTable) {
                              activateTextTableBodyCell(rowIdx, colIdx)
                            } else {
                              toggleBodyCellSelection(rowIdx, colIdx)
                            }
                          }
                        : undefined
                    }
                  >
                    {bodyColumnEditable ? (
                      isTextTable ? (
                        isTextCellEditing({ area: 'body', row: rowIdx, col: colIdx }) ? (
                          <TextCellInput
                            variant="body"
                            autoFocus
                            value={cell}
                            placeholder={ph}
                            onChange={value => setTextCellValue(rowIdx, colIdx, value)}
                            onBlur={deactivateTextCellOnBlur}
                          />
                        ) : (
                          <div className="form-editor-horizontal-table__cell-text-hit">
                            <HorizontalTableCellText value={cell} placeholder={ph} variant="body" />
                          </div>
                        )
                      ) : (
                        <div
                          className={[
                            'form-editor-horizontal-table__cell-input-shell',
                            'form-editor-horizontal-table__cell-input-shell--body',
                          ].join(' ')}
                        >
                          <DeferredBorderlessTextArea
                            className="form-editor-horizontal-table__cell-textarea"
                            value={cell}
                            placeholder={ph}
                            onCommit={next => setTextCellValue(rowIdx, colIdx, next)}
                            onFocus={() => {
                              if (canvasInteractive) {
                                focusBodyCell(rowIdx, colIdx)
                              }
                            }}
                          />
                        </div>
                      )
                    ) : (
                      <HorizontalTableCellText value={cell} placeholder={ph} variant="body" />
                    )}
                  </div>
                )
              }

              const field = getEffectiveHorizontalCellField(p, rowIdx, colIdx)
              const fieldRow = p.fieldDataRows?.[rowIdx] ?? []
              const cell = fieldRow[colIdx] ?? createEmptyFieldCellValue(field)
              const ph = suppressPlaceholderText
                ? ''
                : fieldNonEditCellPlaceholder(field, colIdx, rowIdx)
              const isChoiceField = field.kind === 'single' || field.kind === 'multiple'
              /** partial 잠금(개인정보·제3자): 구시드 주관식도 TextCellInput과 동일 경로 */
              const usePartialLockTextCellInput =
                useSystemSettingsTextCellInput &&
                bodyColumnEditable &&
                (field.kind === 'text' || field.kind === 'subjective')
              const isSubjectiveField = field.kind === 'subjective' && !usePartialLockTextCellInput
              /** 주관식·드롭다운·날짜형 — td 너비 100% */
              const isFullWidthField =
                (field.kind === 'subjective' && !usePartialLockTextCellInput) ||
                field.kind === 'dropdown' ||
                (field.kind === 'dateTime' && field.dateTimeMode === 'date')
              const fieldPlainText = fieldCellValueToPlainText(rehomeForDisplay(field, cell))
              const systemSettingsTextEditing =
                usePartialLockTextCellInput &&
                isTextCellEditing({ area: 'body', row: rowIdx, col: colIdx })
              const wizardCellKey = `application.thirdParty.${p.id}.${rowIdx}.${colIdx}`
              const wizardCellIncomplete =
                registrationWizardValidation?.isHorizontalTableCellIncomplete(wizardCellKey) ===
                true
              return (
                <div
                  key={`cf-${rowIdx}-${colIdx}`}
                  className={[
                    'form-editor-horizontal-table__td',
                    'form-editor-horizontal-table__td--field',
                    wizardCellIncomplete
                      ? 'form-editor-horizontal-table__td--label-required-incomplete'
                      : '',
                    bodyColumnEditable &&
                      isChoiceField &&
                      'form-editor-horizontal-table__td--field-choices',
                    bodyColumnEditable &&
                      isSubjectiveField &&
                      'form-editor-horizontal-table__td--field-subjective',
                    bodyColumnEditable &&
                      isFullWidthField &&
                      'form-editor-horizontal-table__td--field-full',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  role="gridcell"
                  aria-selected={false}
                  onClick={
                    usePartialLockTextCellInput
                      ? e => {
                          if (isEventFromTableInteractive(e.target)) return
                          activateSystemSettingsBodyCell(rowIdx, colIdx)
                        }
                      : canvasInteractive
                        ? e => {
                            if (isEventFromTableInteractive(e.target)) return
                            toggleBodyCellSelection(rowIdx, colIdx)
                          }
                        : undefined
                  }
                >
                  {bodyColumnEditable ? (
                    usePartialLockTextCellInput ? (
                      systemSettingsTextEditing ? (
                        <TextCellInput
                          variant="body"
                          autoFocus
                          value={
                            cell.kind === 'text' || cell.kind === 'subjective' ? cell.value : ''
                          }
                          placeholder={ph}
                          onChange={value =>
                            onChange(
                              horizontalTableSetFieldCellValue(p, rowIdx, colIdx, {
                                kind: 'text',
                                value,
                              })
                            )
                          }
                          onBlur={deactivateTextCellOnBlur}
                        />
                      ) : (
                        // 편집 가능한 셀은 입력칸처럼 테두리를 보인다(QA-0300) — 클릭 한 번으로 TextCellInput 활성
                        <div className="form-editor-horizontal-table__cell-text-hit form-editor-horizontal-table__cell-text-hit--input-like">
                          <HorizontalTableCellText
                            value={fieldPlainText}
                            placeholder={ph}
                            variant="body"
                          />
                        </div>
                      )
                    ) : (
                    <div
                      className={[
                        'form-editor-horizontal-table__cell-input-shell',
                        'form-editor-horizontal-table__cell-input-shell--body',
                        'form-editor-horizontal-table__cell-input-shell--field',
                        isChoiceField &&
                          'form-editor-horizontal-table__cell-input-shell--field-choices',
                        isSubjectiveField &&
                          'form-editor-horizontal-table__cell-input-shell--field-subjective',
                        isFullWidthField &&
                          'form-editor-horizontal-table__cell-input-shell--field-full',
                      ]
                        .filter(Boolean)
                        .join(' ')}
                    >
                      <FieldTableBodyCell
                        field={field}
                        cell={cell}
                        rowIdx={rowIdx}
                        colIdx={colIdx}
                        isEditMode={bodyColumnEditable}
                        ph={ph}
                        borderedTextCell={usePartialLockTextCellInput}
                        inlineCenteredTextCell={
                          unboxedEditableBodyCell && field.kind === 'text'
                        }
                        onFieldChange={v =>
                          onChange(horizontalTableSetFieldCellValue(p, rowIdx, colIdx, v))
                        }
                        onSelectBodyRow={() => focusBodyCell(rowIdx, colIdx)}
                      />
                    </div>
                    )
                  ) : (
                    <HorizontalTableCellText
                      value={fieldPlainText}
                      placeholder={ph}
                      variant="body"
                    />
                  )}
                </div>
              )
            })}
          </div>
        ))}
      </div>

      {p.showBottomText || p.showBottomConsent || p.idTypeWithInput ? (
        <div className="form-editor-horizontal-table__bottom">
          {p.showBottomText ? (
            /* 작성(authoring)·구조 미잠금에서만 하단 설명 편집. write/미리보기·시드 고정 단락은 검정 고정 노출.
             * 신청 정보의 편집 허용 안내는 비선택일 때도 같은 ParagraphInput view를 사용하되
             * 편집 허용 조건과 저장 콜백은 기존대로 선택 시에만 활성화한다. */
            bottomTextEditable || stableDisclaimerLayout ? (
              <ParagraphInput
                type="description"
                className="form-editor-horizontal-table__bottom-input"
                value={p.bottomText}
                isEditMode={bottomTextEditable && (effectiveEditMode || allowDisclaimerBottomTextEdit)}
                onChange={
                  bottomTextEditable
                    ? next => onChange({ ...p, bottomText: next })
                    : undefined
                }
                placeholder="설명을 입력해 주세요"
              />
            ) : (
              <div className="detail-info-form--text form-editor-horizontal-table__bottom-static">
                {p.bottomText}
              </div>
            )
          ) : null}
          {p.idTypeWithInput ? (
            <IdTypeWithInputBody
              paragraph={p.idTypeWithInput}
              onChange={next => onChange({ ...p, idTypeWithInput: next })}
              isEditMode={effectiveEditMode || agreementNoticeIdTypeInteractive}
              documentMode={paymentStatementDisplayMode === 'document'}
              lockResidentIdType={isAgreementNoticeTable}
              templateSingleInputPreview={agreementNoticeIdTypeTemplatePreview}
            />
          ) : null}
          {p.showBottomConsent ? (
            <CmsRadioGroup
              className="form-editor-table-bottom-consent"
              size="medium"
              value={resolveTableBottomConsentRadioValue(
                consentFillMode ? paragraph.bottomConsent : p.bottomConsent,
                {
                  consentFillMode,
                  interactive: bottomConsentInteractive,
                  displayOnly: bottomConsentDisplayOnly,
                }
              )}
              onChange={e => {
                if (bottomConsentDisplayOnly || !bottomConsentInteractive) return
                onChange({ ...p, bottomConsent: e.target.value as TableBottomConsent })
              }}
              disabled={documentReadOnlyView}
              style={
                bottomConsentDisplayOnly || !bottomConsentInteractive
                  ? { pointerEvents: 'none' }
                  : undefined
              }
            >
              <CmsRadio size="medium" value="agree">동의</CmsRadio>
              <CmsRadio size="medium" value="disagree">동의하지 않음</CmsRadio>
            </CmsRadioGroup>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
