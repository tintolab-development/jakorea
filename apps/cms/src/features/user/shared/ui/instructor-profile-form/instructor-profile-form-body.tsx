import { useMemo, useState, type ReactNode } from 'react'
import { Form, Space } from 'antd'
import type { FormInstance } from 'antd/es/form'
import type { FormListFieldData } from 'antd/es/form/FormList'
import {
  INSTRUCTOR_FORM_PLACEHOLDERS,
  INSTRUCTOR_FORM_SECTION_DESCRIPTIONS,
} from '@jakorea/domain/instructor/form-copy'
import {
  getInstructorConsentDocumentGroups,
  getInstructorFormLayout,
} from '@jakorea/domain/instructor/form-layout'
import {
  AddressSearch,
  CmsButton,
  CmsCheckbox,
  CmsCircleAddButton,
  CmsDatePicker,
  CmsInput,
  CmsPhoneInput,
  CmsRadioGroup,
  CmsSelect,
  SchoolSearch,
  SCHOOL_SEARCH_NEIS_LEVELS,
} from '@/shared/ui'
import type { SchoolSearchSelection, SchoolSearchSelectMeta } from '@/shared/ui'
import { DetailInfoForm } from '@/shared/components/detail-info-form'
import { ConsentStatusValue } from '@/shared/ui/consent-status-value'
import { FreeWriteItemsSection } from '@/shared/components/free-write-items-section'
import { ItemDeleteButton } from '@/features/template/ui/shared/item-delete-button'
import { FORM_INPUTS_2_WIDTHS } from '@/features/template/constants/form-input-widths'
import { CmsDateTextInput } from '@/shared/ui/date-text-input'
import { INSTRUCTOR_FEE_GRADE_OPTIONS } from '@/features/program/shared/model/program-wage-info'
import {
  isAgreementInstructorConsentField,
  isInstructorCrimeConsentField,
  resolveInstructorConsentTemplateEntry,
  type InstructorConsentFieldKey,
} from '@/features/user/shared/lib/instructor-consent-field-map'
import { MemberConsentAgreementModal } from '@/features/user/shared/ui/member-consent-agreement-modal'
import { buildInstructorRegisterPaymentStatementProfileValues } from '@/features/user/shared/lib/build-member-payment-statement-consent-autofill'
import { MemberConsentCrimeModal } from '@/features/user/shared/ui/member-consent-crime-modal'
import {
  createEmptyMemberRegisterConsentWriteSnapshots,
  type MemberConsentAgreementDraftSnapshot,
  type MemberConsentCrimeDraftSnapshot,
  type MemberRegisterConsentWriteSnapshots,
} from '@/features/user/shared/lib/member-register-consent-write-snapshot'
import { resolveRegisterConsentDocumentStatusLabel } from '@/features/user/shared/lib/register-consent-status-label'
import { InstructorRegisterEducationSection } from '@/features/user/shared/ui/instructor-register-education-section'
import {
  BUSINESS_INCOME_OPTIONS,
  CAREER_LEVEL_OPTIONS,
  CONSENT_RADIO_OPTIONS,
  EMPTY_CAREER,
  EMPTY_JA_KOREA_ROW,
  EMPTY_LICENSE_OR_AWARD_ROW,
  EMPLOYMENT_STATUS_OPTIONS,
  FORM_ITEM_STYLE,
  GENDER_OPTIONS,
  INSTRUCTOR_FREE_WRITE_ITEMS,
  MEMBER_TYPE_OPTIONS,
  TEACHER_INFO_CONSENT_FIELD,
  TERMS_CONSENT_LABEL_WIDTH,
  INSTRUCTOR_REGISTER_CONSENT_DESCRIPTION,
  INSTRUCTOR_REGISTER_CONSENT_DOCUMENT_LABELS,
  type ConsentValue,
  type InstructorProfileFormValues,
} from './instructor-profile-form-model'
import '../instructor-register-modal.css'

function chunkConsentDocumentRows<T>(items: readonly T[]): T[][] {
  const rows: T[][] = []
  for (let index = 0; index < items.length; index += 2) {
    rows.push(items.slice(index, index + 2) as T[])
  }
  return rows
}

function InstructorCareerRowEdit({
  form,
  field,
  index,
  onAdd,
  onRemove,
}: {
  form: FormInstance<InstructorProfileFormValues>
  field: FormListFieldData
  index: number
  onAdd: () => void
  onRemove: () => void
}) {
  const currentlyEmployed =
    Form.useWatch(['careers', field.name, 'currentlyEmployed'], form) === true

  return (
    <div className="detail-info-form-inputs-wrapper-no-gap instructor-register-modal__field-stack-row">
      <div className="instructor-register-modal__period">
        <Form.Item name={[field.name, 'periodStart']} noStyle>
          <CmsDatePicker
            picker="month"
            inputSize="small"
            placeholder={INSTRUCTOR_FORM_PLACEHOLDERS.careerPeriodStart}
            format="YYYY.MM"
            width={140}
          />
        </Form.Item>
        <span className="instructor-register-modal__tilde" aria-hidden>
          ~
        </span>
        <Form.Item name={[field.name, 'periodEnd']} noStyle>
          <CmsDatePicker
            picker="month"
            inputSize="small"
            placeholder={INSTRUCTOR_FORM_PLACEHOLDERS.careerPeriodEnd}
            format="YYYY.MM"
            width={140}
            disabled={currentlyEmployed}
          />
        </Form.Item>
      </div>
      <DetailInfoForm.InputsSeparator />
      <div className="instructor-register-modal__inline-group">
        <Form.Item name={[field.name, 'companyName']} noStyle>
          <CmsInput
            placeholder={INSTRUCTOR_FORM_PLACEHOLDERS.companyName}
            inputSize="small"
            width={200}
          />
        </Form.Item>
        <Form.Item name={[field.name, 'roleName']} noStyle>
          <CmsInput
            placeholder={INSTRUCTOR_FORM_PLACEHOLDERS.roleName}
            inputSize="small"
            width={200}
          />
        </Form.Item>
        <Form.Item
          name={[field.name, 'currentlyEmployed']}
          valuePropName="checked"
          noStyle
          getValueFromEvent={event => {
            if (event.target.checked) {
              form.setFieldValue(['careers', field.name, 'periodEnd'], null)
            }
            return event.target.checked
          }}
        >
          <CmsCheckbox checkboxSize="medium">재직중</CmsCheckbox>
        </Form.Item>
        {index === 0 ? (
          <CmsCircleAddButton onClick={onAdd} />
        ) : (
          <ItemDeleteButton
            className="item-delete-button"
            aria-label="항목 삭제"
            onClick={onRemove}
          />
        )}
      </div>
    </div>
  )
}

/** Form.Item 자식 — value/onChange로 미동의 시 draft·onValuesChange까지 동기화 */
function ConsentDocumentFieldEdit({
  value,
  snapshot,
  onWrite,
}: {
  value?: ConsentValue
  onChange?: (value: ConsentValue) => void
  /** 이번 세션 작성본 — 초상권 3번·지급조서 제3자 제공 미동의면 「부분 동의」 */
  snapshot?: MemberConsentAgreementDraftSnapshot
  onWrite: () => void
}) {
  return (
    <ConsentStatusValue
      className="instructor-register-modal__consent-document"
      status={resolveRegisterConsentDocumentStatusLabel({ value, snapshot })}
      action={
        <CmsButton variant="secondary" size="h32" type="button" onClick={onWrite}>
          {value === 'agree' ? '동의서 보기' : '동의서 작성'}
        </CmsButton>
      }
    />
  )
}

/** resumeEdit — 강사 상세 수정에서 학력·경력·JA 활동·자격·수상·자유 작성만 (기본 정보·등급·약관 제외) */
export type InstructorProfileFormLayoutVariant = 'register' | 'detailEdit' | 'resumeEdit'

export interface InstructorProfileFormBodyProps {
  form: FormInstance<InstructorProfileFormValues>
  /** 등록 모달 vs 강사 상세 수정 — 기본 정보 행 구성 분기 */
  layoutVariant?: InstructorProfileFormLayoutVariant
  /** Extra rows injected at top of 기본 정보 DetailInfoForm (before 성명) — e.g. 정산현황/JA등급 for detail edit */
  basicInfoPrefix?: ReactNode
  /** Extra field(s) before 사업소득자 — detail edit에서는 Field만 넘기고 Row는 본문에서 조립 */
  basicInfoExtraBeforeBusinessIncome?: ReactNode
  /**
   * 신규 등록 — JA 등급 평가 모달 열기
   */
  onOpenJaGradeEvaluation?: () => void
  /** 신규 등록 모달 세션 — 동의서 작성 draft 보존·복원 */
  consentWriteSnapshots?: MemberRegisterConsentWriteSnapshots
  onSaveConsentAgreementSnapshot?: (
    fieldKey: InstructorConsentFieldKey,
    snapshot: MemberConsentAgreementDraftSnapshot
  ) => void
  onSaveConsentCrimeSnapshot?: (
    fieldKey: InstructorConsentFieldKey,
    snapshot: MemberConsentCrimeDraftSnapshot
  ) => void
  /**
   * 동의서 작성 완료 등 `setFieldValue`로 동의값을 바꾼 뒤 호출.
   * Ant Design Form은 setFieldValue 시 onValuesChange를 호출하지 않음.
   */
  onConsentValuesCommit?: () => void
  /**
   * 학력·경력·JA활동·자격·수상·자유작성·강사등급 등 강사 제출양식 섹션.
   * 순수 교사(`school_teacher`) 상세에서만 false — 기본 정보·약관만.
   * 신규 등록은 교사/일반 모두 동일하게 노출(소속 필드만 분기).
   */
  includeInstructorApplicationSections?: boolean
  className?: string
}

function formatJaEvaluationGradeDisplay(grade: string): string {
  const trimmed = grade.trim()
  if (!trimmed) return ''
  return trimmed.endsWith('등급') ? trimmed : `${trimmed}등급`
}

export function InstructorProfileFormBody({
  form,
  layoutVariant = 'register',
  basicInfoPrefix,
  basicInfoExtraBeforeBusinessIncome,
  onOpenJaGradeEvaluation,
  consentWriteSnapshots = createEmptyMemberRegisterConsentWriteSnapshots(),
  onSaveConsentAgreementSnapshot,
  onSaveConsentCrimeSnapshot,
  onConsentValuesCommit,
  includeInstructorApplicationSections = true,
  className,
}: InstructorProfileFormBodyProps) {
  const isDetailEdit = layoutVariant === 'detailEdit'
  const isResumeEdit = layoutVariant === 'resumeEdit'
  /** 시안(8288:257987) 신규 등록 — 성명·생년월일·연락처·이메일·강사 경력 입력창 200 고정. 상세 수정은 기존 fill 유지 */
  const textInputWidth = isDetailEdit ? '100%' : 200
  const consentSurface = isDetailEdit ? 'cmsDetailEdit' : 'cmsRegister'
  const formLayout = getInstructorFormLayout(consentSurface)
  const consentDocumentItems = getInstructorConsentDocumentGroups(consentSurface).flatMap(
    group => group.items
  )
  const [activeConsentField, setActiveConsentField] = useState<InstructorConsentFieldKey | null>(
    null
  )
  const homeAddress = Form.useWatch('homeAddress', form) ?? ''
  const homeAddressDetail = Form.useWatch('homeAddressDetail', form) ?? ''
  const memberName = Form.useWatch('name', form) ?? ''
  const memberType = Form.useWatch('memberType', form) ?? 'general'
  const schoolName = Form.useWatch('schoolName', form) ?? ''
  const affiliationName = Form.useWatch('affiliationName', form) ?? ''
  const affiliationNone = Form.useWatch('affiliationNone', form) === true
  const jaEvaluationGrade = Form.useWatch('jaEvaluationGrade', form) ?? ''
  const isTeacherMember = memberType === 'school_teacher'
  /** 등록: 교사/일반 동일 노출. 상세: 순수 교사만 prop false */
  const showInstructorApplicationSections = includeInstructorApplicationSections
  /** 등록은 강사 전용 동의 4건도 일반과 동일. 상세 순수 교사만 숨김 */
  const showInstructorConsentDocuments = !isDetailEdit || !isTeacherMember
  const careerLevel = Form.useWatch('careerLevel', form) ?? 'new'

  const activeConsentEntry =
    activeConsentField != null ? resolveInstructorConsentTemplateEntry(activeConsentField) : null
  const paymentStatementProfileValues = useMemo(
    () =>
      !isDetailEdit && activeConsentEntry?.templateId === 'agreement-third-party'
        ? buildInstructorRegisterPaymentStatementProfileValues({
            name: memberName,
            memberType,
            schoolName,
            affiliationName,
            affiliationNone,
            homeAddress,
            homeAddressDetail,
          })
        : null,
    [
      activeConsentEntry?.templateId,
      affiliationName,
      affiliationNone,
      homeAddress,
      homeAddressDetail,
      isDetailEdit,
      memberName,
      memberType,
      schoolName,
    ]
  )

  const handleConsentWrite = (fieldKey: InstructorConsentFieldKey) => {
    setActiveConsentField(fieldKey)
  }

  const handleConsentModalClose = () => {
    setActiveConsentField(null)
  }

  const handleConsentComplete = (fieldKey: InstructorConsentFieldKey) => {
    form.setFieldValue(fieldKey, 'agree')
    setActiveConsentField(null)
    onConsentValuesCommit?.()
  }

  const handleSchoolSelect = (selection: SchoolSearchSelection, meta: SchoolSearchSelectMeta) => {
    // 교사 소속 schoolSelection은 NEIS만 — CareerNet(대학)은 UI·매퍼에서 제외
    if (selection.source !== 'neis') return

    const school = selection.item
    form.setFieldsValue({
      schoolName: school.schulNm.trim(),
      schoolProvider: 'NEIS',
      schoolExternalCode: school.sdSchulCode.trim(),
      schoolEducationOfficeCode: school.atptOfcdcScCode.trim(),
      schoolLevel: school.schulKndScNm.trim(),
      schoolAddress: school.orgRdnma.trim(),
      schoolZipcode: school.orgRdnzc.trim(),
      schoolRegionSido: meta.regionSido,
      schoolRegionSigungu: meta.regionSigungu,
      schoolOrganizationId: undefined,
    })
    onConsentValuesCommit?.()
  }

  const schoolTeacherSchoolFieldEdit = (
    <>
      <Form.Item name="schoolName" noStyle>
        <SchoolSearch
          value={schoolName}
          onChange={nextSchoolName => {
            form.setFieldValue('schoolName', nextSchoolName)
            onConsentValuesCommit?.()
          }}
          onSelect={handleSchoolSelect}
          allowedSchoolLevels={SCHOOL_SEARCH_NEIS_LEVELS}
          placeholder={INSTRUCTOR_FORM_PLACEHOLDERS.schoolName}
          inputSize="small"
          width="100%"
        />
      </Form.Item>
      <Form.Item name="schoolProvider" hidden preserve />
      <Form.Item name="schoolExternalCode" hidden preserve />
      <Form.Item name="schoolEducationOfficeCode" hidden preserve />
      <Form.Item name="schoolLevel" hidden preserve />
      <Form.Item name="schoolAddress" hidden preserve />
      <Form.Item name="schoolZipcode" hidden preserve />
      <Form.Item name="schoolRegionSido" hidden preserve />
      <Form.Item name="schoolRegionSigungu" hidden preserve />
      <Form.Item name="schoolOrganizationId" hidden preserve />
    </>
  )

  const schoolTeacherEmploymentFieldEdit = (
    <Form.Item name="employmentStatus" style={FORM_ITEM_STYLE}>
      <CmsSelect
        placeholder={INSTRUCTOR_FORM_PLACEHOLDERS.employmentStatus}
        inputSize="small"
        width="100%"
        options={EMPLOYMENT_STATUS_OPTIONS}
        withAllOption={false}
        allowClear
      />
    </Form.Item>
  )

  const marketingConsentField = (
    <DetailInfoForm.Field
      label="마케팅 정보 수신 동의"
      labelWidth={TERMS_CONSENT_LABEL_WIDTH}
      view="-"
      edit={
        <Form.Item name="consentMarketing" noStyle>
          {/* CMS 강사 등록·상세 — 마케팅 미동의 고정 */}
          <CmsRadioGroup options={CONSENT_RADIO_OPTIONS} size="medium" disabled />
        </Form.Item>
      }
    />
  )
  const portraitConsentEdit = (
    <Form.Item name="consentPortrait" noStyle>
      <ConsentDocumentFieldEdit
        snapshot={consentWriteSnapshots.agreementByFieldKey.consentPortrait}
        onWrite={() => handleConsentWrite('consentPortrait')}
      />
    </Form.Item>
  )

  const affiliationFieldEdit = isTeacherMember ? (
    <div className="detail-info-form-inputs-wrapper-no-gap">
      <Form.Item name="schoolName" noStyle>
        <SchoolSearch
          value={schoolName}
          onChange={nextSchoolName => {
            form.setFieldValue('schoolName', nextSchoolName)
            onConsentValuesCommit?.()
          }}
          onSelect={handleSchoolSelect}
          allowedSchoolLevels={SCHOOL_SEARCH_NEIS_LEVELS}
          placeholder={INSTRUCTOR_FORM_PLACEHOLDERS.schoolName}
          inputSize="small"
          width={FORM_INPUTS_2_WIDTHS[0]}
        />
      </Form.Item>
      <Form.Item name="schoolProvider" hidden preserve />
      <Form.Item name="schoolExternalCode" hidden preserve />
      <Form.Item name="schoolEducationOfficeCode" hidden preserve />
      <Form.Item name="schoolLevel" hidden preserve />
      <Form.Item name="schoolAddress" hidden preserve />
      <Form.Item name="schoolZipcode" hidden preserve />
      <Form.Item name="schoolRegionSido" hidden preserve />
      <Form.Item name="schoolRegionSigungu" hidden preserve />
      <Form.Item name="schoolOrganizationId" hidden preserve />
      <DetailInfoForm.InputsSeparator />
      <Form.Item name="employmentStatus" noStyle>
        <CmsSelect
          placeholder={INSTRUCTOR_FORM_PLACEHOLDERS.employmentStatus}
          inputSize="small"
          width={FORM_INPUTS_2_WIDTHS[1]}
          options={EMPLOYMENT_STATUS_OPTIONS}
          withAllOption={false}
          allowClear
        />
      </Form.Item>
    </div>
  ) : (
    <div className="instructor-register-modal__affiliation-row">
      <Form.Item name="affiliationName" style={{ ...FORM_ITEM_STYLE, width: 200 }}>
        <CmsInput
          placeholder={INSTRUCTOR_FORM_PLACEHOLDERS.affiliationName}
          inputSize="small"
          width={200}
          disabled={affiliationNone}
        />
      </Form.Item>
      {/* 시안(8288:257987) 신규 등록: 소속 입력창 │ 소속 없음 (앞뒤 16) */}
      {!isDetailEdit ? <DetailInfoForm.InputsSeparator /> : null}
      <Form.Item
        name="affiliationNone"
        valuePropName="checked"
        noStyle
        getValueFromEvent={event => {
          const checked = event.target.checked === true
          if (checked) {
            form.setFieldValue('affiliationName', '')
          }
          return checked
        }}
      >
        <CmsCheckbox checkboxSize="medium">소속 없음</CmsCheckbox>
      </Form.Item>
    </div>
  )

  const instructorCareerFieldEdit = (
    <Form.Item name="instructorCareer" style={FORM_ITEM_STYLE}>
      <CmsInput
        placeholder={INSTRUCTOR_FORM_PLACEHOLDERS.instructorCareer}
        inputSize="small"
        width={textInputWidth}
      />
    </Form.Item>
  )

  const homeAddressFieldEdit = (
    <Space.Compact>
      <Form.Item name="homeAddress" noStyle>
        <AddressSearch
          value={homeAddress}
          onChange={next => {
            form.setFieldValue('homeAddress', next)
            onConsentValuesCommit?.()
          }}
          placeholder={INSTRUCTOR_FORM_PLACEHOLDERS.homeAddress}
          inputSize="small"
          width={240}
        />
      </Form.Item>
      <DetailInfoForm.InputsSeparator />
      <Form.Item name="homeAddressDetail" noStyle>
        <CmsInput
          placeholder={INSTRUCTOR_FORM_PLACEHOLDERS.homeAddressDetail}
          inputSize="small"
          width={240}
        />
      </Form.Item>
    </Space.Compact>
  )

  const businessIncomeFieldEdit = (
    <Form.Item name="isBusinessIncome" noStyle>
      <CmsRadioGroup options={BUSINESS_INCOME_OPTIONS} size="medium" />
    </Form.Item>
  )

  const oneLineIntroRow = (
    <DetailInfoForm.Row type="single">
      <DetailInfoForm.Field
        label="한 줄 소개"
        fullRow
        view="-"
        edit={
          <div className="instructor-register-modal__full-width-input">
            <Form.Item name="oneLineIntro" noStyle>
              <CmsInput
                placeholder={INSTRUCTOR_FORM_PLACEHOLDERS.oneLineIntro}
                inputSize="small"
                width="100%"
              />
            </Form.Item>
          </div>
        }
      />
    </DetailInfoForm.Row>
  )

  const gradeEvaluateButton = (
    <CmsButton
      type="button"
      variant="secondary"
      size="h32"
      adminAction="write"
      disabled={!onOpenJaGradeEvaluation}
      onClick={() => onOpenJaGradeEvaluation?.()}
    >
      등급 평가
    </CmsButton>
  )

  const jaEvaluationGradeFieldEdit =
    jaEvaluationGrade.trim() !== '' ? (
      <div className="instructor-register-modal__ja-grade">
        <span>{formatJaEvaluationGradeDisplay(jaEvaluationGrade)}</span>
        <DetailInfoForm.InputsSeparator />
        {gradeEvaluateButton}
      </div>
    ) : (
      gradeEvaluateButton
    )

  const basicInfoProfileFields = (
    <>
      <DetailInfoForm.Row type="double">
        <DetailInfoForm.Field
          label="성명"
          view="-"
          edit={
            <Form.Item name="name" style={FORM_ITEM_STYLE}>
              <CmsInput
                placeholder={INSTRUCTOR_FORM_PLACEHOLDERS.name}
                inputSize="small"
                width={textInputWidth}
              />
            </Form.Item>
          }
        />
        <DetailInfoForm.Field
          label="성별 및 생년월일"
          view="-"
          edit={
            <span className="detail-info-form-inputs-wrapper-no-gap">
              <Form.Item name="gender" noStyle>
                <CmsRadioGroup options={[...GENDER_OPTIONS]} size="medium" />
              </Form.Item>
              <DetailInfoForm.InputsSeparator />
              <Form.Item
                name="birthDate"
                style={
                  isDetailEdit
                    ? { ...FORM_ITEM_STYLE, flex: '1 1 0', minWidth: 0 }
                    : { ...FORM_ITEM_STYLE, width: 200, flex: '0 0 auto' }
                }
                trigger="onValueChange"
                getValueFromEvent={(value: string) => value}
              >
                <CmsDateTextInput
                  placeholder={INSTRUCTOR_FORM_PLACEHOLDERS.birthDate}
                  maxLength={10}
                  inputSize="small"
                  width={textInputWidth}
                />
              </Form.Item>
            </span>
          }
        />
      </DetailInfoForm.Row>
      <DetailInfoForm.Row type="double">
        <DetailInfoForm.Field
          label="연락처"
          view="-"
          edit={
            <Form.Item name="contact" style={FORM_ITEM_STYLE}>
              <CmsPhoneInput
                placeholder={INSTRUCTOR_FORM_PLACEHOLDERS.contact}
                inputSize="small"
                width={textInputWidth}
              />
            </Form.Item>
          }
        />
        <DetailInfoForm.Field
          label="이메일"
          view="-"
          edit={
            <Form.Item name="email" style={FORM_ITEM_STYLE}>
              <CmsInput
                placeholder={INSTRUCTOR_FORM_PLACEHOLDERS.email}
                inputSize="small"
                width={textInputWidth}
              />
            </Form.Item>
          }
        />
      </DetailInfoForm.Row>
      {isDetailEdit ? (
        isTeacherMember ? (
          <>
            <Form.Item name="memberType" hidden preserve />
            <DetailInfoForm.Row type="double">
              <DetailInfoForm.Field label="소속" view="-" edit={schoolTeacherSchoolFieldEdit} />
              <DetailInfoForm.Field
                label="재직 현황"
                view="-"
                edit={schoolTeacherEmploymentFieldEdit}
              />
            </DetailInfoForm.Row>
          </>
        ) : (
          <>
            <Form.Item name="memberType" hidden preserve />
            <DetailInfoForm.Row type="double">
              <DetailInfoForm.Field label="소속" view="-" edit={affiliationFieldEdit} />
              <DetailInfoForm.Field label="강사 경력" view="-" edit={instructorCareerFieldEdit} />
            </DetailInfoForm.Row>
          </>
        )
      ) : (
        <DetailInfoForm.Row type="double">
          <DetailInfoForm.Field
            label="회원 유형"
            view="-"
            edit={
              <Form.Item name="memberType" noStyle>
                <CmsRadioGroup options={[...MEMBER_TYPE_OPTIONS]} size="medium" />
              </Form.Item>
            }
          />
          <DetailInfoForm.Field label="소속" view="-" edit={affiliationFieldEdit} />
        </DetailInfoForm.Row>
      )}
      {!(isDetailEdit && isTeacherMember) ? (
        isDetailEdit ? (
          <>
            <DetailInfoForm.Row type="single">
              <DetailInfoForm.Field
                label="자택 주소지"
                fullRow
                view="-"
                edit={homeAddressFieldEdit}
              />
            </DetailInfoForm.Row>
            {basicInfoExtraBeforeBusinessIncome ? (
              <DetailInfoForm.Row type="double">
                {basicInfoExtraBeforeBusinessIncome}
                <DetailInfoForm.Field
                  label="사업소득자 여부"
                  view="-"
                  edit={businessIncomeFieldEdit}
                />
              </DetailInfoForm.Row>
            ) : (
              <DetailInfoForm.Row type="single">
                <DetailInfoForm.Field
                  label="사업소득자 여부"
                  fullRow
                  view="-"
                  edit={businessIncomeFieldEdit}
                />
              </DetailInfoForm.Row>
            )}
            {oneLineIntroRow}
          </>
        ) : (
          <>
            <DetailInfoForm.Row type="single">
              <DetailInfoForm.Field
                label="자택 주소지"
                fullRow
                view="-"
                edit={homeAddressFieldEdit}
              />
            </DetailInfoForm.Row>
            <DetailInfoForm.Row type="single">
              <DetailInfoForm.Field
                label="강사 경력"
                fullRow
                view="-"
                edit={instructorCareerFieldEdit}
              />
            </DetailInfoForm.Row>
            {basicInfoExtraBeforeBusinessIncome}
            <DetailInfoForm.Row type="single">
              <DetailInfoForm.Field
                label="사업소득자 여부"
                fullRow
                view="-"
                edit={businessIncomeFieldEdit}
              />
            </DetailInfoForm.Row>
            {oneLineIntroRow}
          </>
        )
      ) : null}
    </>
  )

  return (
    <>
      <div className={className ?? 'instructor-register-modal__stack'}>
        {isResumeEdit ? null : isDetailEdit ? (
          <div className="instructor-register-modal__basic-info-split">
            <DetailInfoForm
              title="기본 정보"
              mode="edit"
              className="instructor-register-modal__basic-info"
            >
              {basicInfoPrefix}
            </DetailInfoForm>
            <DetailInfoForm
              title="기본 정보 — 성명·연락처 등"
              hideHeader
              mode="edit"
              className={[
                'instructor-register-modal__basic-info',
                isTeacherMember
                  ? 'user-basic-info-section--school-teacher-profile-card'
                  : 'user-basic-info-section--instructor-profile-card',
              ].join(' ')}
            >
              {basicInfoProfileFields}
            </DetailInfoForm>
          </div>
        ) : (
          <DetailInfoForm
            title="기본 정보"
            mode="edit"
            className="instructor-register-modal__basic-info"
          >
            {basicInfoPrefix}
            {basicInfoProfileFields}
          </DetailInfoForm>
        )}

        {formLayout.showInstructorGradeSection &&
        showInstructorApplicationSections &&
        !isDetailEdit &&
        !isResumeEdit ? (
          <DetailInfoForm
            title="강사 등급"
            mode="edit"
            className="instructor-register-modal__grade-section"
          >
            <DetailInfoForm.Row type="double">
              <DetailInfoForm.Field
                label="강사비 등급"
                view="-"
                edit={
                  <div className="instructor-register-modal__fee-grade-select">
                    <Form.Item name="instructorFeeGrade" noStyle>
                      <CmsSelect
                        placeholder="강사비 등급을 선택해 주세요"
                        options={INSTRUCTOR_FEE_GRADE_OPTIONS}
                        inputSize="small"
                        width="100%"
                        withAllOption={false}
                        allowClear
                      />
                    </Form.Item>
                  </div>
                }
              />
              <DetailInfoForm.Field
                label="JA 평가 등급"
                view="-"
                edit={
                  <div className="instructor-register-modal__ja-grade-field">
                    <Form.Item name="jaEvaluationGrade" hidden noStyle>
                      <CmsInput inputSize="small" />
                    </Form.Item>
                    {jaEvaluationGradeFieldEdit}
                  </div>
                }
              />
            </DetailInfoForm.Row>
          </DetailInfoForm>
        ) : null}

        {!isDetailEdit && !isResumeEdit ? (
          <DetailInfoForm
            title={formLayout.consent.title}
            mode="edit"
            description={INSTRUCTOR_REGISTER_CONSENT_DESCRIPTION}
            className="instructor-register-modal__consent-heading"
          >
            <div className="instructor-register-modal__consent-form-stack">
              <DetailInfoForm
                title="약관 및 동의"
                hideHeader
                mode="edit"
                className="instructor-register-modal__consent-block"
              >
                <DetailInfoForm.Row type="double">
                  <DetailInfoForm.Field
                    label="서비스 이용약관 동의"
                    required={!isDetailEdit}
                    labelWidth={TERMS_CONSENT_LABEL_WIDTH}
                    view="-"
                    edit={
                      <Form.Item name="consentTermsOfService" noStyle>
                        {/* 상세 수정: 필수 약관 변경 불가 (FE/BE 공통) */}
                        <CmsRadioGroup
                          options={CONSENT_RADIO_OPTIONS}
                          size="medium"
                          disabled={isDetailEdit}
                        />
                      </Form.Item>
                    }
                  />
                  <DetailInfoForm.Field
                    label="개인정보 수집·이용 동의"
                    required={!isDetailEdit}
                    labelWidth={TERMS_CONSENT_LABEL_WIDTH}
                    view="-"
                    edit={
                      <Form.Item name="consentPersonal" noStyle>
                        <CmsRadioGroup
                          options={CONSENT_RADIO_OPTIONS}
                          size="medium"
                          disabled={isDetailEdit}
                        />
                      </Form.Item>
                    }
                  />
                </DetailInfoForm.Row>
                {isTeacherMember ? (
                  <>
                    {/* 교사 회원 — 상세(4427:48874)와 같은 순서: 교사 및 기관 정보 | 마케팅 / 초상권 */}
                    <DetailInfoForm.Row type="double">
                      <DetailInfoForm.Field
                        label={TEACHER_INFO_CONSENT_FIELD.label}
                        required
                        labelWidth={TERMS_CONSENT_LABEL_WIDTH}
                        view="-"
                        edit={
                          <Form.Item name={TEACHER_INFO_CONSENT_FIELD.key} noStyle>
                            <CmsRadioGroup options={CONSENT_RADIO_OPTIONS} size="medium" />
                          </Form.Item>
                        }
                      />
                      {marketingConsentField}
                    </DetailInfoForm.Row>
                    <DetailInfoForm.Row type="single">
                      <DetailInfoForm.Field
                        label="초상권 수집·이용 동의서"
                        fullRow
                        labelWidth={TERMS_CONSENT_LABEL_WIDTH}
                        view="-"
                        edit={portraitConsentEdit}
                      />
                    </DetailInfoForm.Row>
                  </>
                ) : (
                  <DetailInfoForm.Row type="double">
                    {marketingConsentField}
                    <DetailInfoForm.Field
                      label="초상권 수집·이용 동의서"
                      labelWidth={TERMS_CONSENT_LABEL_WIDTH}
                      view="-"
                      edit={portraitConsentEdit}
                    />
                  </DetailInfoForm.Row>
                )}
              </DetailInfoForm>

              {/*
               * 시안(14661:55226 · 8248:145577): 동의서 4건은 소제목·안내 문구 없이 표 1장
               * (지급조서 | 교육진행자 / 성범죄경력 | 행정정보). 묶음 순서·항목·필수 검증은
               * 공용 스키마 `documentGroups` 그대로 — 화면에서만 한 표로 합친다.
               */}
              {showInstructorConsentDocuments && consentDocumentItems.length > 0 ? (
                <DetailInfoForm
                  title="동의서"
                  hideHeader
                  mode="edit"
                  className="instructor-register-modal__consent-block"
                >
                  {chunkConsentDocumentRows(consentDocumentItems).map(row => (
                    <DetailInfoForm.Row
                      key={row.map(item => item.key).join('-')}
                      type={row.length > 1 ? 'double' : 'single'}
                    >
                      {row.map(item => (
                        <DetailInfoForm.Field
                          key={item.key}
                          label={INSTRUCTOR_REGISTER_CONSENT_DOCUMENT_LABELS[item.key] ?? item.label}
                          labelWidth={TERMS_CONSENT_LABEL_WIDTH}
                          view="-"
                          edit={
                            <Form.Item name={item.key} noStyle>
                              <ConsentDocumentFieldEdit
                                snapshot={consentWriteSnapshots.agreementByFieldKey[item.key]}
                                onWrite={() => handleConsentWrite(item.key)}
                              />
                            </Form.Item>
                          }
                        />
                      ))}
                    </DetailInfoForm.Row>
                  ))}
                </DetailInfoForm>
              ) : null}
            </div>
          </DetailInfoForm>
        ) : null}

        {!isDetailEdit && showInstructorApplicationSections ? (
          <>
            <InstructorRegisterEducationSection />

            <DetailInfoForm title="경력사항" mode="edit" className="instructor-register-career">
              <DetailInfoForm.Row type="single">
                <DetailInfoForm.Field
                  label="경력 구분"
                  fullRow
                  view="-"
                  edit={
                    <Form.Item name="careerLevel" noStyle>
                      <CmsRadioGroup options={CAREER_LEVEL_OPTIONS} size="medium" />
                    </Form.Item>
                  }
                />
              </DetailInfoForm.Row>
              {careerLevel === 'experienced' ? (
                <DetailInfoForm.Row type="single" className="instructor-register-modal__multi-row">
                  <DetailInfoForm.Field
                    label="경력 사항"
                      fullRow
                    view="-"
                    edit={
                      <div className="instructor-register-modal__field-stack">
                        <Form.List name="careers">
                          {(fields, { add, remove }) => (
                            <>
                              {fields.map((field, index) => (
                                <InstructorCareerRowEdit
                                  key={field.key}
                                  form={form}
                                  field={field}
                                  index={index}
                                  onAdd={() => add({ ...EMPTY_CAREER })}
                                  onRemove={() => remove(field.name)}
                                />
                              ))}
                            </>
                          )}
                        </Form.List>
                      </div>
                    }
                  />
                </DetailInfoForm.Row>
              ) : null}
            </DetailInfoForm>

            <DetailInfoForm
              title="JA Korea 활동 경험"
              mode="edit"
              className="instructor-register-list-section"
            >
              <DetailInfoForm.Row type="single" className="instructor-register-modal__multi-row">
                <DetailInfoForm.Field
                  label="활동 이력"
                  fullRow
                  view="-"
                  edit={
                    <div className="instructor-register-modal__field-stack">
                      <Form.List name="jaKoreaRows">
                        {(fields, { add, remove }) => (
                          <>
                            {fields.map((field, index) => (
                              <div
                                key={field.key}
                                className="detail-info-form-inputs-wrapper-no-gap instructor-register-modal__field-stack-row"
                              >
                                <div className="instructor-register-modal__period">
                                  <Form.Item name={[field.name, 'periodStart']} noStyle>
                                    <CmsDatePicker
                                      inputSize="small"
                                      placeholder={INSTRUCTOR_FORM_PLACEHOLDERS.jaPeriodStart}
                                      format="YYYY.MM.DD"
                                      width={140}
                                    />
                                  </Form.Item>
                                  <span className="instructor-register-modal__tilde" aria-hidden>
                                    ~
                                  </span>
                                  <Form.Item name={[field.name, 'periodEnd']} noStyle>
                                    <CmsDatePicker
                                      inputSize="small"
                                      placeholder={INSTRUCTOR_FORM_PLACEHOLDERS.jaPeriodEnd}
                                      format="YYYY.MM.DD"
                                      width={140}
                                    />
                                  </Form.Item>
                                </div>
                                <DetailInfoForm.InputsSeparator />
                                <div className="instructor-register-modal__inline-group">
                                  <Form.Item name={[field.name, 'title']} noStyle>
                                    <CmsInput
                                      placeholder={INSTRUCTOR_FORM_PLACEHOLDERS.jaProgramName}
                                      inputSize="small"
                                      width={240}
                                    />
                                  </Form.Item>
                                  <Form.Item name={[field.name, 'note']} noStyle>
                                    <CmsInput
                                      placeholder={INSTRUCTOR_FORM_PLACEHOLDERS.jaNote}
                                      inputSize="small"
                                      width={240}
                                    />
                                  </Form.Item>
                                  {index === 0 ? (
                                    <CmsCircleAddButton
                                      onClick={() => add({ ...EMPTY_JA_KOREA_ROW })}
                                    />
                                  ) : (
                                    <ItemDeleteButton
                                      className="item-delete-button"
                                      aria-label="항목 삭제"
                                      onClick={() => remove(field.name)}
                                    />
                                  )}
                                </div>
                              </div>
                            ))}
                          </>
                        )}
                      </Form.List>
                    </div>
                  }
                />
              </DetailInfoForm.Row>
            </DetailInfoForm>

            <DetailInfoForm
              title="자격 및 면허"
              mode="edit"
              className="instructor-register-list-section"
            >
              <DetailInfoForm.Row type="single" className="instructor-register-modal__multi-row">
                <DetailInfoForm.Field
                  label="자격 및 면허 내역"
                  fullRow
                  view="-"
                  edit={
                    <div className="instructor-register-modal__field-stack">
                      <Form.List name="licenseRows">
                        {(fields, { add, remove }) => (
                          <>
                            {fields.map((field, index) => (
                              <div
                                key={field.key}
                                className="detail-info-form-inputs-wrapper-no-gap instructor-register-modal__field-stack-row"
                              >
                                <Form.Item name={[field.name, 'acquiredYear']} noStyle>
                                  <CmsDatePicker
                                    picker="year"
                                    inputSize="small"
                                    placeholder={INSTRUCTOR_FORM_PLACEHOLDERS.licenseYear}
                                    format="YYYY"
                                    width={140}
                                  />
                                </Form.Item>
                                <DetailInfoForm.InputsSeparator />
                                <div className="instructor-register-modal__inline-group">
                                  <Form.Item name={[field.name, 'title']} noStyle>
                                    <CmsInput
                                      placeholder={INSTRUCTOR_FORM_PLACEHOLDERS.licenseTitle}
                                      inputSize="small"
                                      width={240}
                                    />
                                  </Form.Item>
                                  <Form.Item name={[field.name, 'issuer']} noStyle>
                                    <CmsInput
                                      placeholder={INSTRUCTOR_FORM_PLACEHOLDERS.licenseIssuer}
                                      inputSize="small"
                                      width={240}
                                    />
                                  </Form.Item>
                                  {index === 0 ? (
                                    <CmsCircleAddButton
                                      onClick={() => add({ ...EMPTY_LICENSE_OR_AWARD_ROW })}
                                    />
                                  ) : (
                                    <ItemDeleteButton
                                      className="item-delete-button"
                                      aria-label="항목 삭제"
                                      onClick={() => remove(field.name)}
                                    />
                                  )}
                                </div>
                              </div>
                            ))}
                          </>
                        )}
                      </Form.List>
                    </div>
                  }
                />
              </DetailInfoForm.Row>
            </DetailInfoForm>

            <DetailInfoForm
              title="수상 및 수료"
              mode="edit"
              className="instructor-register-list-section"
            >
              <DetailInfoForm.Row type="single" className="instructor-register-modal__multi-row">
                <DetailInfoForm.Field
                  label="수상 및 수료 내역"
                  fullRow
                  view="-"
                  edit={
                    <div className="instructor-register-modal__field-stack">
                      <Form.List name="awardRows">
                        {(fields, { add, remove }) => (
                          <>
                            {fields.map((field, index) => (
                              <div
                                key={field.key}
                                className="detail-info-form-inputs-wrapper-no-gap instructor-register-modal__field-stack-row"
                              >
                                <Form.Item name={[field.name, 'acquiredYear']} noStyle>
                                  <CmsDatePicker
                                    picker="year"
                                    inputSize="small"
                                    placeholder={INSTRUCTOR_FORM_PLACEHOLDERS.awardYear}
                                    format="YYYY"
                                    width={140}
                                  />
                                </Form.Item>
                                <DetailInfoForm.InputsSeparator />
                                <div className="instructor-register-modal__inline-group">
                                  <Form.Item name={[field.name, 'title']} noStyle>
                                    <CmsInput
                                      placeholder={INSTRUCTOR_FORM_PLACEHOLDERS.awardTitle}
                                      inputSize="small"
                                      width={240}
                                    />
                                  </Form.Item>
                                  <Form.Item name={[field.name, 'issuer']} noStyle>
                                    <CmsInput
                                      placeholder={INSTRUCTOR_FORM_PLACEHOLDERS.licenseIssuer}
                                      inputSize="small"
                                      width={240}
                                    />
                                  </Form.Item>
                                  {index === 0 ? (
                                    <CmsCircleAddButton
                                      onClick={() => add({ ...EMPTY_LICENSE_OR_AWARD_ROW })}
                                    />
                                  ) : (
                                    <ItemDeleteButton
                                      className="item-delete-button"
                                      aria-label="항목 삭제"
                                      onClick={() => remove(field.name)}
                                    />
                                  )}
                                </div>
                              </div>
                            ))}
                          </>
                        )}
                      </Form.List>
                    </div>
                  }
                />
              </DetailInfoForm.Row>
            </DetailInfoForm>

            <FreeWriteItemsSection
              description={INSTRUCTOR_FORM_SECTION_DESCRIPTIONS.freeWrite}
              items={INSTRUCTOR_FREE_WRITE_ITEMS}
              rows={3}
              maxLength={1000}
              placeholder={INSTRUCTOR_FORM_PLACEHOLDERS.freeWrite}
              className={isDetailEdit || isResumeEdit ? 'detail-info-form--gap-bottom' : undefined}
            />
          </>
        ) : null}
      </div>

      {activeConsentField != null &&
      activeConsentEntry != null &&
      isAgreementInstructorConsentField(activeConsentField) ? (
        <MemberConsentAgreementModal
          open
          templateId={activeConsentEntry.templateId}
          modalTitle={activeConsentEntry.modalTitle}
          memberName={memberName}
          savedSnapshot={consentWriteSnapshots.agreementByFieldKey[activeConsentField]}
          paymentStatementProfileValues={paymentStatementProfileValues}
          lockPaymentStatementProfileFields={paymentStatementProfileValues != null}
          onSnapshotSave={snapshot =>
            onSaveConsentAgreementSnapshot?.(activeConsentField, snapshot)
          }
          onClose={handleConsentModalClose}
          onComplete={() => handleConsentComplete(activeConsentField)}
        />
      ) : null}

      {activeConsentField != null && isInstructorCrimeConsentField(activeConsentField) ? (
        <MemberConsentCrimeModal
          open
          savedSnapshot={consentWriteSnapshots.crimeByFieldKey[activeConsentField]}
          onSnapshotSave={snapshot => onSaveConsentCrimeSnapshot?.(activeConsentField, snapshot)}
          onClose={handleConsentModalClose}
          onComplete={() => handleConsentComplete(activeConsentField)}
        />
      ) : null}
    </>
  )
}
