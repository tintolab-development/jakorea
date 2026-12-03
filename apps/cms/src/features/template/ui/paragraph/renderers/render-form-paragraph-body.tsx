import { isApplicationFormThirdPartyConsentParagraph } from '@/features/template/model/application-form-third-party-recipient'
import {
  FORM_EDITOR_MULTIPLE_CHOICE_ITEMS_FOCUS_ID,
  normalizeHorizontalTableParagraph,
  normalizeVerticalTableParagraph,
  type AgreementSystemBodyDisplayMode,
  type FormEditorKind,
  type HorizontalTableRowSelection,
  type SubjectiveParagraph,
  type LectureReportProgramProgressParagraph,
  type UjatJournalEducationInfoParagraph,
  UJAT_EDUCATION_JOURNAL_ISSUANCE_PARAGRAPH_IDS,
  type WritingFormParagraph,
} from '@/features/template/model/writing-form-draft.schema'
import type { UseFormReturn } from 'react-hook-form'
import type { ProgramDetailEditFormValues } from '@/features/program/shared/model/program-detail-edit-schema'
import type { UjatTypedDetail } from '@/features/program/ujat/api/typed-detail-client'
import { AgreementAdminProxyConfirmBlock } from '@/features/template/ui/paragraph/explanation/agreement-admin-proxy-confirm-block'
import { PaymentPreConsentFixedBlock } from '@/features/template/ui/paragraph/explanation/payment-pre-consent-fixed-block'
import { ParagraphInput } from '@/features/template/ui/shared/paragraph-input'
import { isAgreementAdminProxyConfirmHostId } from '@/features/template/lib/agreement-admin-proxy-confirm-paragraphs'
import {
  getStructureLockedPartialLockedBodyColumnIndexes,
  isStructureLockedPartialDisclaimerEdit,
  isStructureLockedPartialShortEssayParagraph,
  isStructureLockedPartialTextParagraph,
} from '@/features/template/lib/structure-locked-paragraph-hint'
import { PERSONAL_INFO_HORIZONTAL_TABLE_DISCLAIMER_PARAGRAPH_IDS } from '@/features/template/lib/personal-info-horizontal-table-disclaimer-paragraph-ids'
import { ExplanationSystem } from '@/features/template/ui/paragraph/explanation/system'
import { StaticDescriptionLines } from '@/features/template/ui/paragraph/explanation/static-description-lines'
import {
  ExplanationText,
  type ExplanationTextBodyDisplayMode,
} from '@/features/template/ui/paragraph/explanation/text'
import { ExplanationTitle } from '@/features/template/ui/paragraph/explanation/title'
import { ExplanationSurveyPeriodReadonly } from '@/features/template/ui/paragraph/explanation/survey-period-readonly'
import {
  titlePeriodEndDisplayText,
  titlePeriodStartDisplayText,
} from '@/features/template/lib/title-with-period-settings'
import { DateField } from '@/features/template/ui/paragraph/single-item/date'
import { TimeField } from '@/features/template/ui/paragraph/single-item/time'
import { Dropdown } from '@/features/template/ui/paragraph/single-item/dropdown'
import { FileAttachment } from '@/features/template/ui/paragraph/single-item/file-attachment'
import { IdTypeWithInput } from '@/features/template/ui/paragraph/single-item/id-type-with-input'
import { MultipleChoice } from '@/features/template/ui/paragraph/single-item/multiple-choice'
import { resolveUjatVolunteerSubmitConfirmationItemLabel } from '@/features/template/lib/ujat-volunteer-submit-confirmation-label'
import { isUjatProgramApplicationVolunteerSingleOptionMultipleChoiceSeed } from '@/features/template/model/ujat-program-application-form-volunteer-draft'
import {
  isUjatProgramApplicationInstitutionApplicationRegionMultipleChoiceSeed,
  isUjatProgramApplicationInstitutionSingleOptionMultipleChoiceSeed,
} from '@/features/template/model/ujat-program-application-form-institution-draft'
import { UjatProgramApplicationApplicationRegionParagraph } from '@/features/template/ui/form-set/application-form/UJAT-institution/paragraphs/application-region-paragraph'
import { UjatProgramApplicationSubmitConfirmationParagraph } from '@/features/template/ui/form-set/application-form/UJAT-institution/paragraphs/submit-confirmation-paragraph'
import { ScaleType } from '@/features/template/ui/paragraph/single-item/scale-type'
import { HorizontalTableParagraphBody } from '@/features/template/ui/paragraph/table/horizontal-table-paragraph-body'
import { VerticalTableParagraphBody } from '@/features/template/ui/paragraph/table/vertical-table-paragraph-body'
import { ScoreSelectParagraphBody } from '@/features/template/ui/paragraph/single-item/score-select-paragraph-body'
import { SessionPlanShortEssay } from '@/features/template/ui/paragraph/single-item/session-plan-short-essay'
import { PROGRAM_APPLICATION_FORM_INSTITUTION_IDS } from '@/features/template/model/program-application-form-institution-draft'
import { isProgramApplicationVolunteerJaExperienceMultipleChoiceSeed } from '@/features/template/model/program-application-form-volunteer-draft'
import { shouldUseProgramApplicationScheduleTemplateAuthoringMode } from '@/features/template/lib/institution-application-schedule-copy'
import { resolveProgramApplicationFormScheduleIsTemplateAuthoringMode } from '@/features/template/lib/resolve-program-application-form-schedule-authoring-mode'
import { ProgramApplicationFormInstitutionScheduleParagraph } from '@/features/template/ui/form-set/application-form/institution/paragraphs/institution-schedule-paragraph'
import type { GeminiVisitingTrainingApplicationFormInstructorBodyOptions } from '@/features/template/ui/form-set/application-form/gemini-instructor/paragraph-body'
import type { EconomyProgramApplicationParagraphBodyOptions } from '@/features/template/ui/form-set/application-form/1c-1s/paragraph-body'
import { PROGRAM_PARTICIPANT_APPLICATION_IDS } from '@/features/template/model/program-application-form-individual-draft'
import { ProgramApplicationFormIndividualScheduleParagraph } from '@/features/template/ui/form-set/application-form/individual/paragraphs/individual-schedule-paragraph'
import type { InstitutionApplicationProgramBridge } from '@/features/program/general/lib/institution-application-program-bridge'
import { LECTURE_REPORT_INSTRUCTOR_INFO_PARAGRAPH_ID } from '@/features/program/general/lib/build-lecture-report-issuance-preview'
import {
  mergeSubjectiveFromShortEssayEdit,
  ShortEssay,
  subjectiveParagraphToShortEssayView,
} from '@/features/template/ui/paragraph/single-item/short-essay'
import { StarRate } from '@/features/template/ui/paragraph/single-item/star-rate'
import {
  UserInfo,
  type UserInfoPreviewValues,
} from '@/features/template/ui/paragraph/single-item/user-info'
import { LectureReportProgramProgress } from '@/features/template/ui/paragraph/single-item/lecture-report-program-progress'
import {
  UjatJournalEducationInfo,
  type UjatJournalEducationInfoAutofill,
} from '@/features/template/ui/paragraph/single-item/ujat-journal-education-info'
import { UserProfileParagraphBody } from '@/features/template/ui/paragraph/single-item/user-profile-paragraph-body'
import type { ParagraphBodyInteractionMode } from '@/features/template/ui/paragraph/renderers/paragraph-body-interaction-mode'
import {
  isFormPreviewReadonlyMode,
  isFormUserLikeVisibleMode,
} from '@/features/template/ui/paragraph/renderers/paragraph-body-interaction-mode'
import type { PaymentStatementCalculationLinesViewModel } from '@/features/template/model/lecture-fee-calculation-lines-sample'
import type { PaymentStatementBasicInfoAutofillValues } from '@/features/template/ui/form-set/detail-forms/payment-statement-basic-info-detail-form'
import type { LectureFeeCalculationAutofillValues } from '@/features/template/ui/form-set/detail-forms/lecture-fee-calculation-detail-form'
import type { PaymentStatementIssuanceParagraphDisplayMode } from '@/features/template/ui/form-set/payment-statement-issuance/display-mode'
import { PAYMENT_STATEMENT_PRE_CONSENT_IDS } from '@/features/template/model/payment-statement-pre-consent-draft'
import { RECEIPT_PRE_CONSENT_IDS } from '@/features/template/model/receipt-pre-consent-draft'
import { AGREEMENT_NOTICE_PARAGRAPH_IDS } from '@/features/template/model/writing-form-draft.schema'
import { AgreementNoticeSubjectFillFields } from '@/features/template/ui/form-set/agreement-notice/agreement-notice-subject-fill-fields'
import { BasicInfoParagraph } from '@/features/template/ui/form-set/payment-statement-issuance/paragraphs/basic-info-paragraph'
import type { ProgramRegistrationParagraphBodyOptions } from '@/features/template/ui/form-set/registration-form/general/paragraph-body'
import type { ProgramApplicationFormInstructorBodyOptions } from '@/features/template/ui/form-set/application-form/instructor/paragraph-body'
import type { ProgramApplicationFormVolunteerBodyOptions } from '@/features/template/ui/form-set/application-form/volunteer/paragraph-body'
import type { UjatProgramApplicationVolunteerBodyOptions } from '@/features/template/ui/form-set/application-form/UJAT-volunteer/paragraph-body'
import type {
  UjatProgramApplicationGradeClassTimeParagraphOptions,
  UjatProgramApplicationGradeInfoParagraphOptions,
} from '@/features/template/ui/form-set/application-form/UJAT-institution/ujat-program-application-institution-body-options'

export type { ProgramApplicationFormInstructorBodyOptions }
export type { ProgramApplicationFormVolunteerBodyOptions }
export type { UjatProgramApplicationVolunteerBodyOptions }
export type { UjatProgramApplicationGradeClassTimeParagraphOptions }
export type { UjatProgramApplicationGradeInfoParagraphOptions }

export type FormUpdateParagraph = (
  id: string,
  updater: (p: WritingFormParagraph) => WritingFormParagraph
) => void

export type { ParagraphBodyInteractionMode }

export type RegistrationWizardValidationHighlightOptions = {
  isFieldIncomplete: (validationKey: string) => boolean
  isParagraphIncomplete: (paragraphId: string) => boolean
  isHorizontalTableCellIncomplete: (cellKey: string) => boolean
}

export type RenderFormParagraphBodyOptions = {
  /** 프로그램 등록 위저드 — 필수 미입력 강조 */
  registrationWizardValidation?: RegistrationWizardValidationHighlightOptions
  /**
   * 등록 위저드 강사·봉사 신청 단계 — 일정 단락은 연동 슬롯 대신 시안 플레이스홀더.
   * 프로그램 상세 신청 미리보기에는 설정하지 않는다.
   */
  registrationWizardApplicationSchedulePlaceholder?: boolean
  horizontalTableRowSelection?: HorizontalTableRowSelection | null
  onHorizontalTableRowSelectionChange?: (next: HorizontalTableRowSelection | null) => void
  /** 세로형 테이블 본문 행 선택(캔버스) — 폼 에디터에서 단일 전역 */
  verticalTableRowSelection?: number | null
  onVerticalTableRowSelectionChange?: (row: number | null) => void
  singleItemListActiveItemId?: string | null
  onSelectSingleItemListItem?: (itemId: string | null) => void
  /** 동의 시스템 단락(날짜·서명) — 기본 authoring; 응답 앱에서 write 전달 */
  agreementSystemDisplayMode?: AgreementSystemBodyDisplayMode
  agreementSystemParticipantName?: string
  agreementSystemNow?: Date
  /** A4 문서 보기 — 포털 제출 전자서명 이미지. 없으면 `(서명)` */
  agreementSystemSignatureImageSrc?: string
  /**
   * 관리자 대리 작성(회원 등록) — 마무리·날짜·서명을 2단 확인 카드로 합침.
   * `agreementSystemParticipantName`과 함께 쓰며, 날짜·서명 단락은 `hiddenParagraphIds`로 숨긴다.
   */
  agreementAdminProxyConfirm?: boolean
  /**
   * 템플릿 관리 > 지급조서·영수증 사전 동의서 작성 화면 — 시안 5767:42072·16046:109928.
   * 확인 문구는 흰 문구 카드(카드 선택 시 문구 수정), 날짜·서명·「JA KOREA 귀하」는 회색 고정 카드로 따로 그린다.
   * 회원 대리 동의(`agreementAdminProxyConfirm`)와 함께 쓰지 않는다.
   */
  agreementConfirmSheetLayout?: boolean
  /**
   * 기본 authoring.
   * - user: 카드 선택은 유지(우측 패널 등)하되, 본문 입력은 카드 비선택에서도 가능(`isBodyInteractive`).
   * - preview: user와 동일하게 본문 노출, 입력은 전부 비활성(프로그램 상세 신청 정보 미리보기).
   */
  paragraphInteractionMode?: ParagraphBodyInteractionMode
  /** id 포함 시 본문·표 편집 비활성(템플릿 고정 단락) */
  structureLockedParagraphIds?: ReadonlySet<string>
  /** 지급조서(발급용) 고정 단락 미리 채움 — 목 또는 발급 대상 회원 매핑 */
  paymentStatementBasicInfoValues?: Partial<PaymentStatementBasicInfoAutofillValues>
  /** true: 지급조서 기본정보에서 「지급 목적」만 비활성, 나머지 필드는 편집 가능(사전 동의 템플릿 등) */
  paymentStatementBasicInfoOnlyPaymentPurposeLocked?: boolean
  /** CMS 강사 신규 등록 fill — 성명·소속·자택 주소 비활성(등록 기본정보 연동) */
  paymentStatementBasicInfoLockedProfileFields?: boolean
  /** 영수증 발급 사전 동의서 — 주민등록번호·소속 행 숨김 */
  paymentStatementBasicInfoHideResidentFields?: boolean
  /** 영수증 정산 신청서(시안 14680:103216) — 주민등록번호 행만 숨김, 소속은 유지 */
  paymentStatementBasicInfoHideResidentNumberRow?: boolean
  /** 편집 가능 모드 — 기본정보 값 변경(성명 → 확인·서명란 동기화) */
  paymentStatementBasicInfoOnValuesChange?: (
    values: PaymentStatementBasicInfoAutofillValues
  ) => void
  /** 강사비 산출 정보 단락 미리 채움 */
  lectureFeeCalculationValues?: Partial<LectureFeeCalculationAutofillValues>
  /** 강사비 산출 내역 단락 — 발급용 테이블 목·실데이터 */
  paymentStatementCalculationLines?: PaymentStatementCalculationLinesViewModel
  /** 지급조서 A4 문서 렌더링 시 disabled 입력 UI를 정적 텍스트로 전환 */
  paymentStatementDisplayMode?: PaymentStatementIssuanceParagraphDisplayMode
  /** 일반 프로그램 등록폼 전용 단락 본문 상태 */
  programRegistration?: ProgramRegistrationParagraphBodyOptions
  /** UJAT 프로그램 등록 폼 시드 단락 — `DetailInfoForm` 본문 */
  ujatProgramRegistration?: boolean
  /** UJAT 등록 Wizard 공통정보 RHF — Overlay Store를 거치지 않는 입력 정본 */
  ujatProgramRegistrationBasicInfoForm?: UseFormReturn<ProgramDetailEditFormValues>
  /** true이면 UJAT 공통정보 단락이 Legacy Overlay hook을 호출하지 않는다. */
  ujatProgramRegistrationBasicInfoOverlayFree?: boolean
  /** UJAT H1/H2 교육 일정 Typed RHF 정본 */
  ujatProgramRegistrationEducationScheduleForm?: UseFormReturn<UjatTypedDetail>
  /** 프로그램 참여자 신청 폼 (학교) 시드 단락 — `DetailInfoForm` 본문 */
  programApplicationFormInstitution?: boolean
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
  /** 저장된 UJAT 프로그램 GET typed halfPlans — 희망일 칩은 overlay보다 이 값을 우선 */
  ujatPreferredEducationScheduleTypedDetail?: UjatTypedDetail | null
  /** UJAT 프로그램 봉사자 신청 폼 시드 단락 — `DetailInfoForm` 본문 */
  ujatProgramApplicationFormVolunteer?: UjatProgramApplicationVolunteerBodyOptions
  /** UJAT 프로그램 학교 신청 폼 — 학년 별 신청 정보(블록 수·카드 헤더「+ 신청 학년 추가」) */
  ujatProgramApplicationGradeInfo?: UjatProgramApplicationGradeInfoParagraphOptions
  /** UJAT 프로그램 학교 신청 폼 — 학년 별 수업 시간(블록·카드 헤더「수업 진행 시간 추가」) */
  ujatProgramApplicationGradeClassTime?: UjatProgramApplicationGradeClassTimeParagraphOptions
  /** 프로그램 참여자 모집 폼 (학교) 시드 단락 — `DetailInfoForm` 본문 */
  applicantRecruitFormInstitution?: boolean
  /** 참여자 모집 폼 — 학교/기관 대상일 때만 최대 강사·학급·일정·차시 입력 */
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
  /** 프로그램 참여자 신청 폼 (개인) 템플릿 편집용 UI */
  programApplicationFormIndividual?: boolean
  /** 프로그램 강사 신청 폼 시드 단락 — 전용 본문·제목 행 액션 */
  programApplicationFormInstructor?: ProgramApplicationFormInstructorBodyOptions
  /** 프로그램 봉사자 신청 폼 시드 단락 — 전용 본문 */
  programApplicationFormVolunteer?: ProgramApplicationFormVolunteerBodyOptions
  /** UJAT 교육일지 교육 정보 단락 — 담당 학교명 등 자동 표시 */
  ujatJournalEducationInfoAutofill?: UjatJournalEducationInfoAutofill | null
  /** user_info 단락 미리보기 셀 값 — UJAT 문서 뷰어의 선택 봉사자 정보 등 */
  userInfoPreviewValues?: UserInfoPreviewValues
  /** A4 문서 본문 스코프 클래스 — 템플릿별 preview CSS 오버라이드 */
  documentPreviewClassName?: string
  /**
   * 구조 잠금 + 작성(authoring)일 때도 객관식·가로형 하단 동의 라디오 등 선택 UI만 조작 가능(미리 체크).
   * preview(회원 동의 작성)에서도 동일하게 하단 동의만 조작 가능.
   * 프로그램 참여자 신청 폼 등 고정 단락 템플릿용.
   */
  structureLockedAuthoringChoicePreview?: boolean
  /**
   * 모집 양식 구조 잠금 — 단락 추가·삭제·유형 변경은 막고, 운영 값(기간·상세·표 셀)은 authoring에서 입력.
   */
  structureLockedAuthoringOperationalFill?: boolean
  /**
   * 프로그램 등록 위저드 신청 양식 — 시드 단락의 신청자 fill(DetailInfoForm·필드형 표 등)만 잠금.
   * 타이틀·설명·텍스트형 TD는 템플릿 관리와 동일하게 편집 가능.
   */
  seedApplicantFillLocked?: boolean
  /**
   * 구조 잠금 시드 — 동의/객관식 라디오를 disabled 스킨 없이 미선택·입력 불가로 표시.
   * (프로그램 등록 신청 양식)
   */
  structureLockedChoiceDisplayOnly?: boolean
  /**
   * 템플릿 관리 동의 양식 작성(authoring) — 표·설명글 하단 동의 라디오를 저장값과 무관하게 미선택·입력 불가로 표시.
   * (시안: 템플릿 관리 화면 라디오는 모두 미선택)
   */
  templateAuthoringConsentChoiceUnselected?: boolean
  /** 초상권 동의 fill — 1번 표 성명·소속 응답 입력만 허용 */
  portraitConsentResponseFieldsInteractive?: boolean
  /**
   * 회원·강사 「동의서 보기」A4 문서(`FormDocumentPreviewBody`) — 응답 칸은 텍스트로, 동의 라디오는 disabled 스킨으로 표시.
   * 시안 5767:42795 등 동의 양식 미리보기 프레임. 템플릿 관리 미리보기·동의서 작성(fill)에는 넘기지 않는다.
   */
  agreementDocumentReadOnlyView?: boolean
  /**
   * 회원 동의 작성(user) — 양식 본문(표 셀·설명글)은 잠금, 하단 동의·지급조서 등 응답 입력은 허용.
   * `preview` 대신 사용(CSS pointer-events 차단 회피).
   */
  agreementConsentFillReadOnlyBody?: boolean
  /** fill에서 양식 잠금이어도 입력을 허용할 단락 id (행정정보 대상자 본인 등) */
  agreementConsentFillInteractiveParagraphIds?: ReadonlySet<string>
  /** 행정정보 공동이용 fill — 표 하단 식별번호 입력만 허용 */
  agreementNoticeIdTypeInteractive?: boolean
  /** 행정정보 fill — prefill된 대상자 본인 항목은 읽기 전용 */
  agreementNoticeSubjectPrefilledReadOnly?: boolean
  /** 현재 조건에 따라 숨겨야 하는 단락 id 목록(에디터/미리보기 공통) */
  hiddenParagraphIds?: ReadonlySet<string>
  /**
   * 프로그램 상세 신청 양식 수정·미리보기 — 기관 「진행 희망 교육 일정」에
   * 템플릿 설정 힌트 대신 프로그램 연동 UI 노출
   */
  programLinkedInstitutionApplicationForm?: boolean
  /** 프로그램 상세 신청 양식 수정·미리보기 — 개인 「진행 희망 교육 일정」 연동 */
  programLinkedIndividualApplicationForm?: boolean
  /** 미리보기 등 — 전역 브리지 대신 프로그램에서 계산한 일정 연동값 */
  institutionApplicationProgramBridge?: InstitutionApplicationProgramBridge
  /** 카탈로그 snapshot — 일정 단락을 schema `items` 객관식으로 표시. 프로그램 상세 연동 미리보기에서는 끄고 공통정보 일정을 쓴다 */
  applicationFormSchemaSnapshotPreview?: boolean
  /** 강의 평가 등 — 설문 기간을 기간 피커 대신 지정 텍스트(「설문 기간 : 시작 ~ 종료」)로 표시 */
  surveyPeriodReadonly?: boolean
  /**
   * 강의평가 작성·미리보기 — 설문자 정보를 상세 정보 폼 규격(라벨 200 · 한 줄 두 항목)으로 표시.
   * 작성(user)에서는 값 칸에 입력을 둔다(제출 검증·응답 `answers`에 들어가는 값).
   */
  lectureEvalRespondentDetailInfo?: boolean
  /** 강의보고서 프로그램 진행 정보 — 프로그램·배정 연동 미리보기(템플릿 안내 대신 실값) */
  lectureReportProgramLinkedPreview?: boolean
  /** 개인형 강의보고서 — 기관명·기관 소재지 숨김 */
  lectureReportHideInstitutionFields?: boolean
  /** 강의보고서 미리보기·PDF — 단락 타이틀 필수(*) 숨김 */
  hideTitleRequiredMark?: boolean
  /** 제출 강의보고서 미리보기 — 실제 첨부 파일 메타데이터 */
  lectureReportFiles?: readonly {
    fileObjectId: number
    originalFileName?: string
  }[]
  /** 회원 동의 작성(fill) — 제목형「작성 기간」본문 슬롯 숨김 */
  hideSurveyWritingPeriod?: boolean
  /** 프로그램 > 설문조사 수정 — 제목 단락「작성 기간」토글 ON 고정(카드 하단 토글 disabled) */
  lockSurveyWritingPeriodToggleOn?: boolean
  /** 만족도조사 일정별 — 제목 단락「작성 기간」날짜 인풋 비활성 */
  lockSurveyWritingPeriodInput?: boolean
}

export function renderFormParagraphBody(
  p: WritingFormParagraph,
  updateParagraph: FormUpdateParagraph,
  isParagraphSelected: boolean,
  _editorKind: FormEditorKind = 'survey',
  options?: RenderFormParagraphBodyOptions
) {
  const paragraphInteractionMode = options?.paragraphInteractionMode ?? 'authoring'
  const isUserLikeVisible = isFormUserLikeVisibleMode(paragraphInteractionMode)
  const isPreviewReadonly = isFormPreviewReadonlyMode(paragraphInteractionMode)
  const isCardSelected = isParagraphSelected
  const structureLocked = options?.structureLockedParagraphIds?.has(p.id) ?? false
  const consentFillBodyReadOnly = options?.agreementConsentFillReadOnlyBody === true
  const consentFillParagraphInteractive =
    consentFillBodyReadOnly &&
    (options?.agreementConsentFillInteractiveParagraphIds?.has(p.id) ?? false)
  const lockedAuthoringOperationalFill =
    structureLocked &&
    options?.structureLockedAuthoringOperationalFill === true &&
    paragraphInteractionMode === 'authoring' &&
    !isPreviewReadonly
  /** 신청 시드 주관식 — 표 partial 셀과 같이 선택 시 본문(안내 텍스트) 수정 */
  const structureLockedPartialShortEssayEdit =
    structureLocked &&
    isStructureLockedPartialShortEssayParagraph(p.id) &&
    paragraphInteractionMode === 'authoring' &&
    !isPreviewReadonly &&
    isParagraphSelected
  /**
   * 구조 잠금: 작성(authoring)에서는 카드 선택만으로는 본문 편집 불가.
   * 모집 양식(`structureLockedAuthoringOperationalFill`): 운영 값 입력은 허용.
   * 신청 시드 주관식(`structureLockedPartialShortEssayEdit`): 안내 텍스트 수정 허용.
   * user + `agreementConsentFillReadOnlyBody`: 양식 본문만 잠금(동의서 작성).
   * user + interactive id 예외(대상자 본인 등): 응답 입력 허용.
   * user(일반): 잠긴 시드도 입력 가능. `preview`는 항상 비활성.
   */
  const isBodyInteractive = isPreviewReadonly
    ? false
    : structureLocked
      ? lockedAuthoringOperationalFill ||
        structureLockedPartialShortEssayEdit ||
        (paragraphInteractionMode === 'user' &&
          (!consentFillBodyReadOnly || consentFillParagraphInteractive))
      : paragraphInteractionMode === 'user' || isParagraphSelected
  const structureLockedConsentChoiceInteractive =
    structureLocked &&
    options?.structureLockedAuthoringChoicePreview === true &&
    (paragraphInteractionMode === 'authoring' ||
      paragraphInteractionMode === 'preview' ||
      (paragraphInteractionMode === 'user' && consentFillBodyReadOnly))
  const lockedAuthoringChoicePreview =
    structureLockedConsentChoiceInteractive && paragraphInteractionMode === 'authoring'
  /** 프로그램 등록 신청 — 시드 선택 UI는 일반 스킨·미선택·입력 불가 */
  const structureLockedChoiceDisplayOnly =
    structureLocked &&
    options?.structureLockedChoiceDisplayOnly === true &&
    paragraphInteractionMode === 'authoring'
  /** 하단 동의 라디오 — 프로그램 등록 시드 잠금 또는 템플릿 관리 동의 양식 작성 */
  const bottomConsentChoiceDisplayOnly =
    structureLockedChoiceDisplayOnly ||
    (options?.templateAuthoringConsentChoiceUnselected === true &&
      paragraphInteractionMode === 'authoring')
  switch (p.variant) {
    case 'survey_title_with_period':
      /* 작성 기간 ON이면 단락 비선택(포커스 해제) 상태에서도 기간 입력란 노출 — 비선택은 읽기 전용 */
      if (options?.hideSurveyWritingPeriod === true) return null
      if (!(p.showWritingPeriodOnForm ?? false)) return null
      if (options?.surveyPeriodReadonly) {
        return (
          <ExplanationSurveyPeriodReadonly
            startAt={p.startAt}
            endAt={p.endAt}
            startFallback={titlePeriodStartDisplayText(p)}
            endFallback={titlePeriodEndDisplayText(p)}
          />
        )
      }
      const titlePeriodEditMode = isUserLikeVisible || isCardSelected
      return (
        <ExplanationTitle
          paragraph={p}
          onChange={next => updateParagraph(p.id, () => next)}
          isEditMode={titlePeriodEditMode}
          periodInputDisabled={options?.lockSurveyWritingPeriodInput === true}
        />
      )
    case 'user_profile':
      return (
        <UserProfileParagraphBody
          paragraph={p}
          onChange={next => updateParagraph(p.id, () => next)}
          isEditMode={isBodyInteractive}
        />
      )
    case 'score_select':
      return (
        <ScoreSelectParagraphBody
          paragraph={p}
          onChange={next => updateParagraph(p.id, () => next)}
          isEditMode={isBodyInteractive}
        />
      )
    case 'subjective': {
      const sp = p as SubjectiveParagraph
      const view = subjectiveParagraphToShortEssayView(sp)
      return (
        <ShortEssay
          paragraph={view}
          onChange={next =>
            updateParagraph(sp.id, () => mergeSubjectiveFromShortEssayEdit(sp, next))
          }
          isCardSelected={isCardSelected}
          isBodyInteractive={isBodyInteractive}
          paragraphInteractionMode={paragraphInteractionMode}
          activeItemId={isBodyInteractive ? options?.singleItemListActiveItemId : null}
          onSelectItem={isBodyInteractive ? options?.onSelectSingleItemListItem : undefined}
        />
      )
    }
    case 'agreement_explanation_text': {
      if (
        options?.agreementAdminProxyConfirm === true &&
        isAgreementAdminProxyConfirmHostId(p.id)
      ) {
        const consentText = 'bodyText' in p ? String(p.bodyText ?? '') : ''
        /** 템플릿 관리 작성 — 카드 구성은 그대로 두고 동의 문구만 캔버스에서 편집 (문구 수정 전부 가능) */
        const consentAuthoring = paragraphInteractionMode === 'authoring' && !isPreviewReadonly
        return (
          <AgreementAdminProxyConfirmBlock
            consentText={consentText}
            memberName={options.agreementSystemParticipantName ?? ''}
            now={options.agreementSystemNow}
            editable={consentAuthoring ? isBodyInteractive : undefined}
            consentPlaceholder={
              consentAuthoring && 'bodyPlaceholder' in p && typeof p.bodyPlaceholder === 'string'
                ? p.bodyPlaceholder
                : undefined
            }
            onConsentTextChange={
              consentAuthoring
                ? next =>
                    updateParagraph(p.id, cur =>
                      cur.kind === 'single_item' && cur.variant === 'agreement_explanation_text'
                        ? { ...cur, bodyText: next }
                        : cur
                    )
                : undefined
            }
          />
        )
      }
      if (
        options?.agreementConfirmSheetLayout === true &&
        options.agreementAdminProxyConfirm !== true &&
        isAgreementAdminProxyConfirmHostId(p.id)
      ) {
        /** 템플릿 관리 지급조서·영수증 사전 동의서 — 흰 문구 카드, 카드 선택 시 문구 수정 (시안 5767:42072·16046:109928) */
        const consentText = 'bodyText' in p ? String(p.bodyText ?? '') : ''
        const consentAuthoring = paragraphInteractionMode === 'authoring' && !isPreviewReadonly
        return (
          <PaymentPreConsentFixedBlock tone="white" className="payment-pre-consent-fixed-block--consent-line">
            {consentAuthoring ? (
              <ParagraphInput
                type="description"
                className="paragraph-input--explanation-body payment-pre-consent-fixed-block__consent-input"
                isEditMode={isBodyInteractive}
                value={consentText}
                placeholder="텍스트를 작성해 주세요"
                onChange={
                  isBodyInteractive
                    ? next =>
                        updateParagraph(p.id, cur =>
                          cur.kind === 'single_item' && cur.variant === 'agreement_explanation_text'
                            ? { ...cur, bodyText: next }
                            : cur
                        )
                    : undefined
                }
              />
            ) : (
              consentText
            )}
          </PaymentPreConsentFixedBlock>
        )
      }
      const isPaymentPreConsentIntro =
        (p.id === PAYMENT_STATEMENT_PRE_CONSENT_IDS.intro ||
          p.id === RECEIPT_PRE_CONSENT_IDS.intro) &&
        structureLocked
      const isPaymentPreConsentWhiteSheetBar =
        (p.id === PAYMENT_STATEMENT_PRE_CONSENT_IDS.midConsentLine ||
          p.id === PAYMENT_STATEMENT_PRE_CONSENT_IDS.finalConfirm ||
          p.id === RECEIPT_PRE_CONSENT_IDS.midConsentLine ||
          p.id === RECEIPT_PRE_CONSENT_IDS.finalConfirm) &&
        structureLocked &&
        options?.agreementAdminProxyConfirm !== true
      const isAgreementNoticeExplanationParagraph =
        p.id === AGREEMENT_NOTICE_PARAGRAPH_IDS.institution ||
        p.id === AGREEMENT_NOTICE_PARAGRAPH_IDS.purpose
      const shouldRenderDisabledPlaceholder =
        structureLocked &&
        (p.paragraphTitle?.trim().length ?? 0) > 0 &&
        !isBodyInteractive &&
        paragraphInteractionMode === 'authoring' &&
        !isAgreementNoticeExplanationParagraph
      /* 구조 잠금 + 라벨 있는 설명글_텍스트형 — 단락 공통 `ExplanationText`의 Disabled CmsInput.
         행정정보 이용기관·이용사무는 설명글 텍스트형 placeholder UI를 유지한다. */
      let explanationBodyDisplayMode: ExplanationTextBodyDisplayMode = 'input'
      if (isPaymentPreConsentIntro || isPaymentPreConsentWhiteSheetBar) {
        explanationBodyDisplayMode = 'static-body'
      } else if (shouldRenderDisabledPlaceholder) {
        explanationBodyDisplayMode = 'disabled-placeholder'
      }
      /** 행정정보 이용기관·이용사무 — 시드 구조 잠금이어도 authoring에서 본문 텍스트 수정 허용 */
      const isAgreementNoticeExplanationEditMode =
        isAgreementNoticeExplanationParagraph &&
        !isPreviewReadonly &&
        paragraphInteractionMode === 'authoring'
      return (
        <ExplanationText
          paragraph={p}
          onChange={next => updateParagraph(p.id, () => next)}
          isEditMode={isAgreementNoticeExplanationEditMode || isBodyInteractive}
          bodyDisplayMode={explanationBodyDisplayMode}
          bottomConsentInteractive={isBodyInteractive || structureLockedConsentChoiceInteractive}
          bottomConsentDisplayOnly={bottomConsentChoiceDisplayOnly}
          consentFillMode={consentFillBodyReadOnly}
        />
      )
    }
    case 'horizontal_table': {
      const hp = normalizeHorizontalTableParagraph(
        p as Extract<WritingFormParagraph, { variant: 'horizontal_table' }>
      )
      /* 필드형: 단락 카드 비선택이어도 셀 인풋·피커 유지. 동의서 fill은 양식 본문만 잠금.
       * 텍스트형 셀 편집은 구조 미잠금(사용자 신규/복제)일 때만. 카탈로그 행정정보 구비서류 표는 고정.
       * 개인정보·제3자 시드: 구조 잠금이어도 일부 셀·하단 안내만 authoring 수정 허용. */
      const structureLockedPartialTextAuthoring =
        structureLocked &&
        isStructureLockedPartialTextParagraph(hp.id) &&
        paragraphInteractionMode === 'authoring' &&
        !isPreviewReadonly
      const structureLockedPartialTextEdit =
        structureLockedPartialTextAuthoring && isParagraphSelected
      /**
       * 신청 양식 제3자 동의 「제공받는 곳」 — 단락 카드를 먼저 고르지 않아도 한 번 클릭으로 바로 입력(QA-0300).
       * 하단 안내 수정은 기존처럼 단락 선택 후에만 연다(`structureLockedPartialTextEdit`).
       */
      const thirdPartyRecipientDirectEdit =
        structureLocked &&
        isStructureLockedPartialTextParagraph(hp.id) &&
        isApplicationFormThirdPartyConsentParagraph(hp.id) &&
        paragraphInteractionMode === 'authoring' &&
        !isPreviewReadonly
      const partialBodyCellEdit = structureLockedPartialTextEdit || thirdPartyRecipientDirectEdit
      const isTextTableAuthoringEdit =
        hp.tableFlavor === 'text' &&
        paragraphInteractionMode === 'authoring' &&
        !isPreviewReadonly &&
        !structureLocked
      const isEditMode =
        isTextTableAuthoringEdit ||
        partialBodyCellEdit ||
        lockedAuthoringOperationalFill ||
        (!isPreviewReadonly &&
          (!structureLocked ||
            consentFillParagraphInteractive ||
            (paragraphInteractionMode === 'user' && !consentFillBodyReadOnly)) &&
          (paragraphInteractionMode === 'user' ||
            isParagraphSelected ||
            hp.tableFlavor === 'field'))
      /** 표 격자·헤더 행 선택(민트 스트로크) — 작성(authoring) + 구조 미잠금 */
      const tableCanvasInteractive =
        !structureLocked &&
        paragraphInteractionMode === 'authoring' &&
        (hp.tableFlavor === 'field' || hp.tableFlavor === 'text' || isParagraphSelected)
      const lockedBodyColumnIndexes = partialBodyCellEdit
        ? getStructureLockedPartialLockedBodyColumnIndexes(hp.id, hp.columnHeaders.length)
        : undefined
      const lockColumnHeaders =
        PERSONAL_INFO_HORIZONTAL_TABLE_DISCLAIMER_PARAGRAPH_IDS.has(hp.id) &&
        !tableCanvasInteractive
      return (
        <HorizontalTableParagraphBody
          paragraph={p}
          onChange={next => updateParagraph(p.id, () => next)}
          isEditMode={isEditMode}
          tableCanvasInteractive={tableCanvasInteractive}
          lockedBodyColumnIndexes={lockedBodyColumnIndexes}
          lockColumnHeaders={lockColumnHeaders}
          allowDisclaimerBottomTextEdit={
            structureLockedPartialTextEdit && isStructureLockedPartialDisclaimerEdit(hp.id)
          }
          preserveDisclaimerBottomTextLayout={
            structureLockedPartialTextAuthoring && isStructureLockedPartialDisclaimerEdit(hp.id)
          }
          bottomConsentPreviewInAuthoring={structureLockedConsentChoiceInteractive}
          bottomConsentDisplayOnly={bottomConsentChoiceDisplayOnly}
          consentFillMode={consentFillBodyReadOnly}
          tableRowSelection={options?.horizontalTableRowSelection}
          onTableRowSelectionChange={options?.onHorizontalTableRowSelectionChange}
          paymentStatementBasicInfoValues={options?.paymentStatementBasicInfoValues}
          paymentStatementBasicInfoOnlyPaymentPurposeLocked={
            options?.paymentStatementBasicInfoOnlyPaymentPurposeLocked
          }
          paymentStatementBasicInfoHideResidentNumberRow={
            options?.paymentStatementBasicInfoHideResidentNumberRow
          }
          lectureFeeCalculationValues={options?.lectureFeeCalculationValues}
          paymentStatementCalculationLines={options?.paymentStatementCalculationLines}
          paymentStatementDisplayMode={options?.paymentStatementDisplayMode}
          agreementNoticeIdTypeInteractive={
            options?.agreementNoticeIdTypeInteractive === true ||
            (p.id === AGREEMENT_NOTICE_PARAGRAPH_IDS.table &&
              paragraphInteractionMode === 'authoring' &&
              !isPreviewReadonly)
          }
          programRegistration={options?.programRegistration}
          ujatProgramRegistration={options?.ujatProgramRegistration}
          ujatProgramRegistrationBasicInfoForm={options?.ujatProgramRegistrationBasicInfoForm}
          ujatProgramRegistrationBasicInfoOverlayFree={
            options?.ujatProgramRegistrationBasicInfoOverlayFree
          }
          ujatProgramRegistrationEducationScheduleForm={
            options?.ujatProgramRegistrationEducationScheduleForm
          }
          programApplicationFormInstitution={options?.programApplicationFormInstitution}
          programLinkedInstitutionApplicationForm={options?.programLinkedInstitutionApplicationForm}
          programApplicationFormEconomyInstitution={
            options?.programApplicationFormEconomyInstitution
          }
          programApplicationFormTrainedTeachersInstitution={
            options?.programApplicationFormTrainedTeachersInstitution
          }
          programApplicationFormGeminiInstitution={options?.programApplicationFormGeminiInstitution}
          programApplicationFormGeminiInstructor={options?.programApplicationFormGeminiInstructor}
          ujatProgramApplicationFormInstitution={options?.ujatProgramApplicationFormInstitution}
          ujatPreferredEducationScheduleTypedDetail={
            options?.ujatPreferredEducationScheduleTypedDetail
          }
          ujatProgramApplicationFormVolunteer={options?.ujatProgramApplicationFormVolunteer}
          ujatProgramApplicationGradeInfo={options?.ujatProgramApplicationGradeInfo}
          ujatProgramApplicationGradeClassTime={options?.ujatProgramApplicationGradeClassTime}
          applicantRecruitFormInstitution={options?.applicantRecruitFormInstitution}
          showInstitutionApplicationLimits={options?.showInstitutionApplicationLimits}
          applicantRecruitInstitutionLayoutVariant={
            options?.applicantRecruitInstitutionLayoutVariant
          }
          applicantRecruitInstitutionDefaults={options?.applicantRecruitInstitutionDefaults}
          applicantRecruitInstitutionRecruitLimitVisibility={
            options?.applicantRecruitInstitutionRecruitLimitVisibility
          }
          applicantRecruitInstitutionTemplateAuthoringMode={
            options?.applicantRecruitInstitutionTemplateAuthoringMode
          }
          economyRecruitFormInstitution={options?.economyRecruitFormInstitution}
          trainedTeachersRecruitFormInstitution={options?.trainedTeachersRecruitFormInstitution}
          ujatRecruitFormInstitution={options?.ujatRecruitFormInstitution}
          applicantRecruitFormIndividual={options?.applicantRecruitFormIndividual}
          recruitFormInstructor={options?.recruitFormInstructor}
          recruitFormVolunteer={options?.recruitFormVolunteer}
          geminiRecruitForm={options?.geminiRecruitForm}
          ujatRecruitFormVolunteer={options?.ujatRecruitFormVolunteer}
          ujatRecruitParagraphProps={options?.ujatRecruitParagraphProps}
          programApplicationFormInstructor={
            options?.programApplicationFormInstructor == null
              ? undefined
              : {
                  ...options.programApplicationFormInstructor,
                  isTemplateAuthoringMode:
                    resolveProgramApplicationFormScheduleIsTemplateAuthoringMode({
                      paragraphInteractionMode,
                      programLinkedPreview:
                        options.programApplicationFormInstructor.programLinkedPreview,
                      registrationWizardApplicationSchedulePlaceholder:
                        options.registrationWizardApplicationSchedulePlaceholder,
                    }),
                  readOnlyPreview: isPreviewReadonly,
                }
          }
          programApplicationFormVolunteer={
            options?.programApplicationFormVolunteer == null
              ? undefined
              : {
                  ...options.programApplicationFormVolunteer,
                  isTemplateAuthoringMode:
                    resolveProgramApplicationFormScheduleIsTemplateAuthoringMode({
                      paragraphInteractionMode,
                      programLinkedPreview:
                        options.programApplicationFormVolunteer.programLinkedPreview,
                      registrationWizardApplicationSchedulePlaceholder:
                        options.registrationWizardApplicationSchedulePlaceholder,
                    }),
                  readOnlyPreview: isPreviewReadonly,
                }
          }
          programApplicationFormIndividual={options?.programApplicationFormIndividual}
          registrationWizardValidation={options?.registrationWizardValidation}
          paragraphInteractionMode={paragraphInteractionMode}
        />
      )
    }
    case 'ujat_journal_education_info': {
      const jp = p as UjatJournalEducationInfoParagraph
      return (
        <UjatJournalEducationInfo
          paragraph={jp}
          onChange={next => updateParagraph(jp.id, () => next)}
          isEditMode={isBodyInteractive}
          autofill={options?.ujatJournalEducationInfoAutofill}
          previewReadonly={isUserLikeVisible || isPreviewReadonly}
          previewSkin="surface"
          isTemplateAuthoringMode={paragraphInteractionMode === 'authoring'}
        />
      )
    }
    case 'lecture_report_program_progress': {
      const lr = p as LectureReportProgramProgressParagraph
      const linkedPreview = options?.lectureReportProgramLinkedPreview === true
      return (
        <LectureReportProgramProgress
          paragraph={lr}
          onChange={next => updateParagraph(lr.id, () => next)}
          isEditMode={isBodyInteractive}
          isTemplateAuthoringMode={
            paragraphInteractionMode === 'authoring' && !linkedPreview
          }
          previewReadonly={linkedPreview || isPreviewReadonly}
          previewSkin="surface"
          hideInstitutionFields={options?.lectureReportHideInstitutionFields === true}
        />
      )
    }
    case 'vertical_table': {
      if (
        p.id === PAYMENT_STATEMENT_PRE_CONSENT_IDS.paymentRecord ||
        p.id === RECEIPT_PRE_CONSENT_IDS.paymentRecord
      ) {
        return (
          <BasicInfoParagraph
            values={options?.paymentStatementBasicInfoValues}
            displayMode={options?.paymentStatementDisplayMode ?? 'editor'}
            onlyPaymentPurposeLocked={options?.paymentStatementBasicInfoOnlyPaymentPurposeLocked}
            lockedProfileFields={options?.paymentStatementBasicInfoLockedProfileFields}
            hideResidentFields={
              options?.paymentStatementBasicInfoHideResidentFields === true ||
              p.id === RECEIPT_PRE_CONSENT_IDS.paymentRecord
            }
            onValuesChange={options?.paymentStatementBasicInfoOnValuesChange}
          />
        )
      }
      const vp = normalizeVerticalTableParagraph(
        p as Extract<WritingFormParagraph, { variant: 'vertical_table' }>
      )
      const isVerticalTextTableAuthoringEdit =
        vp.verticalTableFlavor === 'text' &&
        paragraphInteractionMode === 'authoring' &&
        !isPreviewReadonly &&
        !structureLocked
      const dateTimeCellsInteractive = isBodyInteractive || lockedAuthoringChoicePreview
      const tableCanvasInteractive = !structureLocked && paragraphInteractionMode === 'authoring'
      const verticalTableEditMode = isVerticalTextTableAuthoringEdit || isBodyInteractive
      return (
        <VerticalTableParagraphBody
          paragraph={vp}
          onChange={next => updateParagraph(p.id, () => normalizeVerticalTableParagraph(next))}
          isEditMode={verticalTableEditMode}
          dateTimeCellsInteractive={dateTimeCellsInteractive}
          tableCanvasInteractive={tableCanvasInteractive}
          tableRowSelection={options?.verticalTableRowSelection}
          onTableRowSelectionChange={options?.onVerticalTableRowSelectionChange}
          portraitConsentResponseFieldsInteractive={
            options?.portraitConsentResponseFieldsInteractive
          }
          portraitSeedPresetLocked={structureLocked}
          bottomConsentInteractive={structureLockedConsentChoiceInteractive}
          bottomConsentDisplayOnly={bottomConsentChoiceDisplayOnly}
          consentFillMode={consentFillBodyReadOnly}
        />
      )
    }
    case 'system': {
      if (
        p.kind === 'description' &&
        p.variant === 'system' &&
        (p.systemPreset === 'agreement_date' || p.systemPreset === 'agreement_signature')
      ) {
        return (
          <ExplanationSystem
            paragraph={p}
            onChange={next => updateParagraph(p.id, () => next)}
            isEditMode={isBodyInteractive}
            displayMode={options?.agreementSystemDisplayMode ?? 'authoring'}
            participantName={options?.agreementSystemParticipantName}
            now={options?.agreementSystemNow}
            signatureImageSrc={options?.agreementSystemSignatureImageSrc}
          />
        )
      }
      return null
    }
    case 'closing': {
      if (
        options?.agreementAdminProxyConfirm === true &&
        isAgreementAdminProxyConfirmHostId(p.id) &&
        p.kind === 'description' &&
        p.variant === 'closing'
      ) {
        return (
          <AgreementAdminProxyConfirmBlock
            consentText={p.body}
            memberName={options.agreementSystemParticipantName ?? ''}
            now={options.agreementSystemNow}
          />
        )
      }
      if (
        options?.agreementConfirmSheetLayout === true &&
        p.kind === 'description' &&
        p.variant === 'closing' &&
        (p.id === PAYMENT_STATEMENT_PRE_CONSENT_IDS.closingRecipient ||
          p.id === RECEIPT_PRE_CONSENT_IDS.closingRecipient)
      ) {
        /** 「JA KOREA 귀하」 — 날짜·서명과 같은 회색 고정 카드 (시안 5767:42072·16046:109928) */
        return <PaymentPreConsentFixedBlock tone="disabled">{p.body}</PaymentPreConsentFixedBlock>
      }
      if (
        options?.agreementConfirmSheetLayout === true &&
        options.agreementAdminProxyConfirm !== true &&
        p.kind === 'description' &&
        p.variant === 'closing' &&
        isAgreementAdminProxyConfirmHostId(p.id)
      ) {
        /**
         * 확인 문구 — 흰 문구 카드, 카드 선택 시 문구 수정.
         * 첫 줄은 확인 문구(24/700), 둘째 줄부터는 회색 안내(18/500) — 행정정보 5767:41434 · 교육진행자 서약서 5767:41865.
         */
        const closingAuthoring = paragraphInteractionMode === 'authoring' && !isPreviewReadonly
        const [confirmLine = '', ...noteLines] = p.body.split('\n')
        const noteText = noteLines.join('\n')
        const hasNote = noteLines.length > 0
        const updateBody = (nextConfirm: string, nextNote: string) =>
          updateParagraph(p.id, cur =>
            cur.kind === 'description' && cur.variant === 'closing'
              ? { ...cur, body: hasNote ? `${nextConfirm}\n${nextNote}` : nextConfirm }
              : cur
          )
        return (
          <PaymentPreConsentFixedBlock tone="white" className="payment-pre-consent-fixed-block--consent-line">
            {closingAuthoring ? (
              <ParagraphInput
                type="description"
                className="paragraph-input--explanation-body payment-pre-consent-fixed-block__consent-input"
                isEditMode={isBodyInteractive}
                value={confirmLine}
                placeholder="텍스트를 작성해 주세요"
                onChange={isBodyInteractive ? next => updateBody(next, noteText) : undefined}
              />
            ) : (
              confirmLine
            )}
            {hasNote ? (
              closingAuthoring ? (
                <ParagraphInput
                  type="description"
                  className="paragraph-input--explanation-body payment-pre-consent-fixed-block__note-input"
                  isEditMode={isBodyInteractive}
                  value={noteText}
                  placeholder="안내 문구를 작성해 주세요"
                  onChange={isBodyInteractive ? next => updateBody(confirmLine, next) : undefined}
                />
              ) : (
                <span className="payment-pre-consent-fixed-block__note">{noteText}</span>
              )
            ) : null}
          </PaymentPreConsentFixedBlock>
        )
      }
      return null
    }
    case 'static_description_lines':
      if (p.kind !== 'description' || p.variant !== 'static_description_lines') return null
      /* 템플릿 관리 작성 — 줄 문구 편집(회원 화면·미리보기는 정적 표시) */
      if (paragraphInteractionMode === 'authoring' && !isPreviewReadonly) {
        return (
          <StaticDescriptionLines
            paragraph={p}
            isEditMode={isBodyInteractive}
            onChange={next => updateParagraph(p.id, () => next)}
          />
        )
      }
      return <StaticDescriptionLines paragraph={p} />
    case 'short_essay': {
      if (p.id === AGREEMENT_NOTICE_PARAGRAPH_IDS.subject && paragraphInteractionMode === 'user') {
        return (
          <AgreementNoticeSubjectFillFields
            paragraph={p}
            onChange={next => updateParagraph(p.id, () => next)}
            isBodyInteractive={isBodyInteractive}
          />
        )
      }
      return (
        <ShortEssay
          paragraph={p}
          onChange={next => updateParagraph(p.id, () => next)}
          isCardSelected={isCardSelected}
          isBodyInteractive={isBodyInteractive}
          authoringEditsPlaceholder={structureLockedPartialShortEssayEdit}
          paragraphInteractionMode={paragraphInteractionMode}
          activeItemId={isBodyInteractive ? options?.singleItemListActiveItemId : null}
          onSelectItem={isBodyInteractive ? options?.onSelectSingleItemListItem : undefined}
          readOnlyFilledItems={
            options?.agreementNoticeSubjectPrefilledReadOnly === true &&
            p.id === 'agreement-notice-subject'
          }
        />
      )
    }
    case 'session_plan_short_essay':
      return (
        <SessionPlanShortEssay
          paragraph={p}
          onChange={next => updateParagraph(p.id, () => next)}
          isCardSelected={isCardSelected}
          isBodyInteractive={isBodyInteractive}
          paragraphInteractionMode={paragraphInteractionMode}
          activeItemId={isBodyInteractive ? options?.singleItemListActiveItemId : null}
          onSelectItem={isBodyInteractive ? options?.onSelectSingleItemListItem : undefined}
        />
      )
    case 'multiple_choice': {
      if (
        options?.applicationFormSchemaSnapshotPreview !== true &&
        options?.programApplicationFormInstitution === true &&
        p.id === PROGRAM_APPLICATION_FORM_INSTITUTION_IDS.scheduleChoice
      ) {
        return (
          <ProgramApplicationFormInstitutionScheduleParagraph
            readOnlyPreview={isPreviewReadonly}
            isTemplateAuthoringMode={shouldUseProgramApplicationScheduleTemplateAuthoringMode(
              p.id,
              paragraphInteractionMode,
              options
            )}
            programBridge={options?.institutionApplicationProgramBridge}
          />
        )
      }
      if (
        options?.applicationFormSchemaSnapshotPreview !== true &&
        options?.programApplicationFormIndividual === true &&
        p.id === PROGRAM_PARTICIPANT_APPLICATION_IDS.scheduleChoice
      ) {
        return (
          <ProgramApplicationFormIndividualScheduleParagraph
            readOnlyPreview={isPreviewReadonly}
            isTemplateAuthoringMode={shouldUseProgramApplicationScheduleTemplateAuthoringMode(
              p.id,
              paragraphInteractionMode,
              options
            )}
            programBridge={options?.institutionApplicationProgramBridge}
          />
        )
      }
      if (isUjatProgramApplicationInstitutionApplicationRegionMultipleChoiceSeed(p.id)) {
        return (
          <UjatProgramApplicationApplicationRegionParagraph
            readOnlyPreview={isPreviewReadonly}
            choiceDisplayOnly={structureLockedChoiceDisplayOnly}
            fallbackLabels={p.items.map(item => item.label)}
          />
        )
      }
      if (
        options?.ujatProgramApplicationFormInstitution === true &&
        isUjatProgramApplicationInstitutionSingleOptionMultipleChoiceSeed(p.id)
      ) {
        return (
          <UjatProgramApplicationSubmitConfirmationParagraph
            paragraph={p}
            onChange={next => updateParagraph(p.id, () => next)}
            readOnlyPreview={isPreviewReadonly}
            choiceDisplayOnly={structureLockedChoiceDisplayOnly}
            replaceYearPlaceholder={paragraphInteractionMode !== 'authoring'}
          />
        )
      }
      const ujatVolunteerRecruitCohort =
        paragraphInteractionMode === 'user'
          ? options?.ujatProgramApplicationFormVolunteer?.recruitCohortLabel
          : undefined
      const resolveItemDisplayLabel =
        paragraphInteractionMode === 'user' &&
        options?.ujatProgramApplicationFormVolunteer?.enabled === true &&
        isUjatProgramApplicationVolunteerSingleOptionMultipleChoiceSeed(p.id)
          ? (item: { id: string; label: string }) =>
              resolveUjatVolunteerSubmitConfirmationItemLabel(
                item.label,
                ujatVolunteerRecruitCohort
              )
          : undefined
      const suppressMcItemsEditor =
        structureLocked || isProgramApplicationVolunteerJaExperienceMultipleChoiceSeed(p.id)
      const usesMcItemsFocus = !suppressMcItemsEditor && options?.onSelectSingleItemListItem != null
      const itemsEditActive = suppressMcItemsEditor
        ? false
        : usesMcItemsFocus
          ? isCardSelected &&
            options?.singleItemListActiveItemId === FORM_EDITOR_MULTIPLE_CHOICE_ITEMS_FOCUS_ID
          : isCardSelected
      return (
        <MultipleChoice
          paragraph={p}
          onChange={next => updateParagraph(p.id, () => next)}
          isCardSelected={isCardSelected}
          isBodyInteractive={
            isBodyInteractive ||
            lockedAuthoringChoicePreview ||
            structureLockedConsentChoiceInteractive
          }
          paragraphInteractionMode={paragraphInteractionMode}
          preservePreviewSelectionOnCardBlur={structureLockedConsentChoiceInteractive}
          choiceDisplayOnly={structureLockedChoiceDisplayOnly}
          itemsEditActive={itemsEditActive}
          onActivateItemsEditor={
            usesMcItemsFocus
              ? () =>
                  options!.onSelectSingleItemListItem!(FORM_EDITOR_MULTIPLE_CHOICE_ITEMS_FOCUS_ID)
              : undefined
          }
          resolveItemDisplayLabel={resolveItemDisplayLabel}
        />
      )
    }
    case 'dropdown':
      return (
        <Dropdown
          paragraph={p}
          onChange={next => updateParagraph(p.id, () => next)}
          isEditMode={isBodyInteractive}
        />
      )
    case 'date':
      return (
        <DateField
          paragraph={p}
          onChange={next => updateParagraph(p.id, () => next)}
          isCardSelected={isCardSelected}
          isBodyInteractive={isBodyInteractive}
          paragraphInteractionMode={paragraphInteractionMode}
        />
      )
    case 'time':
      return (
        <TimeField
          paragraph={p}
          onChange={next => updateParagraph(p.id, () => next)}
          isCardSelected={isCardSelected}
          isBodyInteractive={isBodyInteractive}
          paragraphInteractionMode={paragraphInteractionMode}
        />
      )
    case 'star_rate':
      return (
        <StarRate
          paragraph={p}
          onChange={next => updateParagraph(p.id, () => next)}
          isCardSelected={isCardSelected}
          isBodyInteractive={isBodyInteractive}
          paragraphInteractionMode={paragraphInteractionMode}
        />
      )
    case 'scale_type':
      return (
        <ScaleType
          paragraph={p}
          onSelectPreviewItem={selectedPreviewItemId =>
            updateParagraph(p.id, cur =>
              cur.kind === 'single_item' && cur.variant === 'scale_type'
                ? { ...cur, selectedPreviewItemId }
                : cur
            )
          }
          isCardSelected={isCardSelected}
          isBodyInteractive={isBodyInteractive}
          paragraphInteractionMode={paragraphInteractionMode}
        />
      )
    case 'user_info':
      /**
       * 구조 잠금 시드(UJAT 봉사자 정보 등)도 authoring에서 노출 필드 칩 토글 허용.
       * (카드 미선택이어도 가능 — 미리보기·저장의 selectedUserFieldKeys 연동)
       */
      const isUserInfoFieldSelectEditMode = isPreviewReadonly
        ? false
        : structureLocked && paragraphInteractionMode === 'authoring'
          ? true
          : isBodyInteractive
      return (
        <UserInfo
          paragraph={p}
          onChange={next => updateParagraph(p.id, () => next)}
          isEditMode={isUserInfoFieldSelectEditMode}
          layout={isUserLikeVisible ? 'previewTable' : 'chips'}
          answerEditable={paragraphInteractionMode === 'user'}
          previewValues={
            options?.userInfoPreviewValues ??
            (p.kind === 'single_item' && p.variant === 'user_info' ? p.fieldAnswers : undefined)
          }
          forceTwoColumnRow={p.id === UJAT_EDUCATION_JOURNAL_ISSUANCE_PARAGRAPH_IDS.volunteerInfo}
          // 설문 단락의 설문자 정보만 — UJAT 교육일지 봉사자 정보·강의보고서 강사 정보는 기존 표
          surveyRespondentPreview={
            p.id !== UJAT_EDUCATION_JOURNAL_ISSUANCE_PARAGRAPH_IDS.volunteerInfo &&
            p.id !== LECTURE_REPORT_INSTRUCTOR_INFO_PARAGRAPH_ID
          }
          lectureEvalRespondentDetailInfo={options?.lectureEvalRespondentDetailInfo === true}
        />
      )
    case 'file_attachment':
      return (
        <FileAttachment
          paragraph={p}
          onChange={next => updateParagraph(p.id, () => next)}
          isEditMode={isBodyInteractive}
        />
      )
    case 'id_type_with_input':
      if (p.kind !== 'single_item' || p.variant !== 'id_type_with_input') return null
      const isAgreementNoticeIdTypeAuthoringEdit =
        p.id === AGREEMENT_NOTICE_PARAGRAPH_IDS.idType &&
        paragraphInteractionMode === 'authoring' &&
        !isPreviewReadonly
      return (
        <IdTypeWithInput
          paragraph={p}
          onChange={next => updateParagraph(p.id, () => next)}
          isEditMode={isAgreementNoticeIdTypeAuthoringEdit || isBodyInteractive}
        />
      )
  }
}
