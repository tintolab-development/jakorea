/**
 * 산출 내역서 → 지급조서(발급용) 미리보기·PDF 바인딩
 */

import type {
  PaymentOrderAdminInstructorDetail,
  PaymentOrderAdminInstructorDetailProgramRow,
  PaymentOrderAdminInstructorRow,
  PaymentOrderAdminLineProcessingStatus,
  PaymentOrderAdminProgramDetail,
  PaymentOrderAdminProgramDetailInstructorRow,
  PaymentOrderAdminProgramRow,
  PaymentOrderCalculationStatementSessionBlock,
  PaymentOrderProgramCalculationStatement,
} from '@/features/settlement-management/model/payment-order-admin-list'
import {
} from '@/features/settlement-management/model/payment-order-admin-list'
import type { AccountPaymentStatusDetail } from '@/features/settlement-management/model/account-payments-list'
import { PAYMENT_STATEMENT_ISSUANCE_DOCUMENT_TITLE } from '@/features/program/general/lib/participating-instructor-payment-statement-issuance-view'
import { formatAsiaSeoulYymmdd } from '@/features/settlement-management/api/account-payments/settlement-form-download'
import type { PaymentStatementCalculationLinesViewModel } from '@/features/template/model/lecture-fee-calculation-lines-sample'
import type { LectureFeeCalculationAutofillValues } from '@/features/template/ui/form-set/detail-forms/lecture-fee-calculation-detail-form'
import type { PaymentStatementBasicInfoAutofillValues } from '@/features/template/ui/form-set/detail-forms/payment-statement-basic-info-detail-form'
import type { RenderFormParagraphBodyOptions } from '@/features/template/ui/paragraph/renderers/render-form-paragraph-body'

/** 지급조서 양식 고정 문구 — 목 회원 데이터가 아님 */
const PAYMENT_STATEMENT_PAYMENT_PURPOSE = '강사비 또는 활동비 지급'

function presentText(value: string | undefined): string {
  const trimmed = value?.trim() ?? ''
  if (!trimmed || trimmed === '-' || trimmed === '—' || trimmed === '–') return ''
  return trimmed
}

/** 지급조서 확인 완료·지급 대기·계좌 지급 완료(라인 `rejected` 라벨) */
export const PAYMENT_ORDER_LINE_STATUSES_ELIGIBLE_FOR_PAYMENT_STATEMENT_ISSUE: readonly PaymentOrderAdminLineProcessingStatus[] =
  ['confirmed', 'awaiting_payment', 'rejected']

export function isPaymentOrderLineEligibleForPaymentStatementIssue(
  status: PaymentOrderAdminLineProcessingStatus
): boolean {
  return PAYMENT_ORDER_LINE_STATUSES_ELIGIBLE_FOR_PAYMENT_STATEMENT_ISSUE.includes(status)
}

export interface PaymentStatementIssuanceFromCalculationInput {
  instructorNameKo: string
  nameEn?: string
  addressDisplay?: string
  addressRoad?: string
  addressDetail?: string
  bankName?: string
  accountNumber?: string
  accountHolder?: string
  affiliation?: string
  residentRegistrationNumber?: string
  programName: string
  lectureFeeStandardTitle: string
  lectureFeeStandardAmount: string
  businessIncomeEarnerLabel: string
  /**
   * 「교육 진행 차시」 = 강사비 산정에 적용된 인정 차시
   * (정산 상세 `SettlementFrontendResponse.recognizedSessionCount`, 신청서 문서 `calcInfo.recognizedSessionCount`와 같은 값).
   * 프로그램 진행 회차(`programSessionProgressDisplay`)·회차 번호로 대체하지 않는다. 없으면 빈칸.
   */
  recognizedSessionCount?: number | null
  blocks: PaymentOrderCalculationStatementSessionBlock[]
  formulaLabel: string
  totalAmount: number
}

function sanitizeFileNamePart(value: string): string {
  return value.replace(/[\\/:*?"<>|]/g, '_').trim() || '-'
}

function stripAmountDisplayOverrides(
  blocks: PaymentOrderCalculationStatementSessionBlock[]
): PaymentOrderCalculationStatementSessionBlock[] {
  return blocks.map(block => ({
    ...block,
    lines: block.lines.map(line => {
      const { amountDisplayOverride: _omit, ...rest } = line
      return rest
    }),
  }))
}

function buildCalculationLines(
  input: PaymentStatementIssuanceFromCalculationInput
): PaymentStatementCalculationLinesViewModel {
  return {
    blocks: stripAmountDisplayOverrides(input.blocks),
    formulaLabel: input.formulaLabel,
    totalAmount: input.totalAmount,
  }
}

function splitResidentForIssuance(raw: string | undefined): {
  residentFront: string
  residentBack: string
} {
  const trimmed = presentText(raw)
  if (!trimmed) return { residentFront: '', residentBack: '' }
  if (trimmed.includes('-')) {
    const [front, ...rest] = trimmed.split('-')
    return { residentFront: front ?? '', residentBack: rest.join('-') }
  }
  if (trimmed.length > 6) {
    return { residentFront: trimmed.slice(0, 6), residentBack: trimmed.slice(6) }
  }
  return { residentFront: trimmed, residentBack: '' }
}

function buildBasicInfoValues(
  input: PaymentStatementIssuanceFromCalculationInput
): Partial<PaymentStatementBasicInfoAutofillValues> {
  const nameKo = presentText(input.instructorNameKo)
  const addressRoad =
    presentText(input.addressRoad) || presentText(input.addressDisplay)
  const addressDetail = presentText(input.addressDetail)
  const affiliation = presentText(input.affiliation)
  const { residentFront, residentBack } = splitResidentForIssuance(
    input.residentRegistrationNumber
  )
  return {
    nameKo,
    nameEn: presentText(input.nameEn),
    addressRoad,
    addressDetail,
    bankName: presentText(input.bankName),
    accountNumber: presentText(input.accountNumber),
    accountHolder: presentText(input.accountHolder),
    paymentPurpose: PAYMENT_STATEMENT_PAYMENT_PURPOSE,
    affiliation,
    noAffiliation: !affiliation,
    residentFront,
    residentBack,
  }
}

function buildLectureFeeCalculationValues(
  input: PaymentStatementIssuanceFromCalculationInput
): Partial<LectureFeeCalculationAutofillValues> {
  const businessIncomeLabel = presentText(input.businessIncomeEarnerLabel)
  const isBusinessIncome =
    businessIncomeLabel === '해당' ||
    (businessIncomeLabel.includes('해당') && !businessIncomeLabel.includes('없음'))
  const hasTravel = input.blocks.some(b => b.lines.some(l => l.kind === 'travel'))
  const hasLodging = input.blocks.some(b => b.lines.some(l => l.kind === 'lodging'))
  const lectureFeeTotal = input.blocks
    .flatMap(b => b.lines)
    .filter(l => l.kind === 'lecture_fee')
    .reduce((s, l) => s + l.amount, 0)

  const sessionCount =
    input.recognizedSessionCount != null ? String(input.recognizedSessionCount) : ''

  const lectureFeeType = presentText(input.lectureFeeStandardTitle)
  const lectureFeeAmount = presentText(input.lectureFeeStandardAmount)

  return {
    lectureFeeType,
    feeBasisLeft: '',
    feeBasisRight: lectureFeeAmount ? `기본 : ${lectureFeeAmount}` : '',
    businessIncomeLeft: businessIncomeLabel,
    businessIncomeRight: businessIncomeLabel
      ? isBusinessIncome
        ? '사업 소득 3.3% 적용'
        : '기타 소득 8.8% 적용'
      : '',
    sessionCount,
    sessionHours: '',
    transportFee: hasTravel,
    lodgingFee: hasLodging,
    totalStudents: '',
    totalLectureFee: lectureFeeTotal > 0 ? lectureFeeTotal.toLocaleString('ko-KR') : '',
  }
}

/**
 * 미리보기 상단 파일명 — 서버 PDF 이름 규칙(`[JA Korea] 지급조서_{수취인}_{YYMMDD}`)과 같은 형식.
 * 화면에 발급일이 없어 오늘 날짜(Asia/Seoul)를 쓴다. 실제 저장 이름은 서버 헤더를 따른다.
 */
export function buildPaymentStatementIssuanceFileNameFromCalculation(
  input: PaymentStatementIssuanceFromCalculationInput,
  now: Date = new Date()
): string {
  const name = sanitizeFileNamePart(input.instructorNameKo.replace(/[/\\]/g, ','))
  return `[JA Korea] ${PAYMENT_STATEMENT_ISSUANCE_DOCUMENT_TITLE}_${name}_${formatAsiaSeoulYymmdd(now)}`
}

/** 산출 내역서(프로그램 맥락) → 지급조서 발급용 본문 옵션 */
export function buildPaymentStatementIssuanceViewOptionsFromCalculation(
  input: PaymentStatementIssuanceFromCalculationInput
): RenderFormParagraphBodyOptions {
  return {
    paymentStatementBasicInfoValues: buildBasicInfoValues(input),
    lectureFeeCalculationValues: buildLectureFeeCalculationValues(input),
    paymentStatementCalculationLines: buildCalculationLines(input),
    paymentStatementDisplayMode: 'document',
  }
}

export function mapProgramCalculationStatementToIssuanceInput(
  statement: Extract<PaymentOrderProgramCalculationStatement, { context: 'program' }>
): PaymentStatementIssuanceFromCalculationInput {
  return {
    instructorNameKo: presentText(statement.basic.instructorNameKo),
    programName: presentText(statement.basic.programName),
    lectureFeeStandardTitle: presentText(statement.basic.lectureFeeStandardTitle),
    lectureFeeStandardAmount: presentText(statement.basic.lectureFeeStandardAmount),
    businessIncomeEarnerLabel: presentText(statement.basic.businessIncomeEarnerLabel),
    recognizedSessionCount: statement.basic.recognizedSessionCount ?? null,
    blocks: statement.blocks,
    formulaLabel: statement.formulaLabel,
    totalAmount: statement.totalAmount,
  }
}

export function mapInstructorCalculationStatementToIssuanceInput(
  statement: Extract<PaymentOrderProgramCalculationStatement, { context: 'instructor' }>
): PaymentStatementIssuanceFromCalculationInput {
  const bankParts = presentText(statement.basic.settlementAccountBankNumberPart).split(/\s+/)
  const bankName = presentText(bankParts[0])
  const accountNumber = presentText(bankParts.slice(1).join(' '))
  return {
    instructorNameKo: presentText(statement.basic.nameKo),
    nameEn: presentText(statement.basic.nameEn),
    addressDisplay: presentText(statement.basic.addressDisplay),
    addressRoad: presentText(statement.basic.addressRoad),
    addressDetail: presentText(statement.basic.addressDetail),
    bankName,
    accountNumber,
    accountHolder: presentText(statement.basic.settlementAccountHolderPart),
    affiliation: presentText(statement.basic.affiliation),
    residentRegistrationNumber: presentText(statement.basic.residentRegistrationNumber),
    programName: presentText(statement.basic.programName),
    lectureFeeStandardTitle: presentText(statement.basic.lectureFeeStandardTitle),
    lectureFeeStandardAmount: presentText(statement.basic.lectureFeeStandardAmount),
    businessIncomeEarnerLabel: presentText(statement.basic.businessIncomeEarnerLabel),
    recognizedSessionCount: statement.basic.recognizedSessionCount ?? null,
    blocks: statement.blocks,
    formulaLabel: statement.formulaLabel,
    totalAmount: statement.totalAmount,
  }
}

export function mapAccountPaymentStatusDetailToIssuanceInput(
  detail: AccountPaymentStatusDetail
): PaymentStatementIssuanceFromCalculationInput {
  const bankParts = presentText(detail.basic.settlementAccountBankNumberPart).split(/\s+/)
  const bankName = presentText(bankParts[0])
  const accountNumber = presentText(bankParts.slice(1).join(' '))
  return {
    instructorNameKo: presentText(detail.basic.nameKo),
    nameEn: presentText(detail.basic.nameEn),
    addressDisplay: presentText(detail.basic.addressDisplay),
    bankName,
    accountNumber,
    accountHolder: presentText(detail.basic.settlementAccountHolderPart),
    programName: presentText(detail.basic.programName),
    lectureFeeStandardTitle: presentText(detail.basic.lectureFeeStandardTitle),
    lectureFeeStandardAmount: presentText(detail.basic.lectureFeeStandardAmount),
    businessIncomeEarnerLabel: presentText(detail.basic.businessIncomeEarnerLabel),
    recognizedSessionCount: detail.basic.recognizedSessionCount ?? null,
    blocks: detail.blocks,
    formulaLabel: detail.formulaLabel,
    totalAmount: detail.totalAmount,
  }
}

export type PaymentStatementIssuancePayload = {
  paragraphBodyOptions: RenderFormParagraphBodyOptions
  fileName: string
  settlementId?: number
  /** 영수증(참여자·봉사자) 지급조서 — 영수증 신청 문서 API로 미리보기·다운로드한다 */
  receiptSettlementApplication?: { settlementApplicationId: number; revisionNo?: number }
}

export function buildPaymentStatementIssuancePayloadFromCalculationStatement(
  statement: PaymentOrderProgramCalculationStatement
): PaymentStatementIssuancePayload | null {
  if (statement.context !== 'program' && statement.context !== 'instructor') {
    return null
  }

  const input =
    statement.context === 'program'
      ? mapProgramCalculationStatementToIssuanceInput(statement)
      : mapInstructorCalculationStatementToIssuanceInput(statement)

  return {
    paragraphBodyOptions: buildPaymentStatementIssuanceViewOptionsFromCalculation(input),
    fileName: buildPaymentStatementIssuanceFileNameFromCalculation(input),
  }
}

export function buildMockProgramDetailLinePaymentStatementIssuancePayload(
  programRow: PaymentOrderAdminProgramRow,
  programDetail: PaymentOrderAdminProgramDetail,
  lineRow: PaymentOrderAdminProgramDetailInstructorRow
): PaymentStatementIssuancePayload {
  void programRow
  void programDetail
  void lineRow
  throw new Error('지급조서 발급 mock 경로가 제거되었습니다. settlement remote API를 사용하세요.')
}

export function buildMockInstructorDetailLinePaymentStatementIssuancePayload(
  instructorRow: PaymentOrderAdminInstructorRow,
  instructorDetail: PaymentOrderAdminInstructorDetail,
  lineRow: PaymentOrderAdminInstructorDetailProgramRow
): PaymentStatementIssuancePayload {
  void instructorRow
  void instructorDetail
  void lineRow
  throw new Error('지급조서 발급 mock 경로가 제거되었습니다. settlement remote API를 사용하세요.')
}
