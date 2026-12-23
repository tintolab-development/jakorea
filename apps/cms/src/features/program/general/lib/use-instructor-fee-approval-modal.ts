import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Dayjs } from 'dayjs'
import { INSTRUCTOR_FEE_GRADE_OPTIONS } from '@/features/program/shared/model/program-wage-info'
import type { ApplicantInstructorLectureFeeBasisType } from '@/features/program/shared/model/applicant-instructor'
import type { PermissionModalNotifyTiming } from '@/shared/components/permission-modal'
import {
  buildLectureFeeBasisDisplay,
  parseLectureFeeAmountDigits,
  resolveInstructorFeeGradeCode,
  resolveProgramBasisFeePolicyFromWageRows,
} from './applicant-instructor-lecture-fee-basis'
import type { InstructorApplicationFeePolicyContext } from './applicant-instructor-lecture-fee-basis'
import {
  getDefaultManualNotifyAt,
  isFutureNotificationTime,
} from '@/shared/lib/notification-schedule'

export type InstructorFeeApprovalConfirmDetail = {
  lectureFeeBasisType: ApplicantInstructorLectureFeeBasisType
  /** API 전송용 — 라벨 또는 GRADE_* 코드 */
  instructorFeeGrade: string
  instructorFeeGradeLabel: string | null
  lectureFeeMeasure: string | null
  lectureFeeAmount: string | null
  lectureFeeBasisDisplay: string | undefined
  notifyTiming: PermissionModalNotifyTiming
  manualNotifyAt?: Dayjs | null
}

export function resolveDefaultInstructorFeeGrade(
  instructorFeeGradeLabel: string | undefined,
  options = INSTRUCTOR_FEE_GRADE_OPTIONS
): string {
  const trimmed = instructorFeeGradeLabel?.trim()
  if (trimmed && options.some(option => option.value === trimmed)) {
    return trimmed
  }
  return options[0]!.value
}

export function canConfirmInstructorFeeApproval(params: {
  /** null = 강사비 책정 방식 미선택 — 승인할 수 없다 */
  lectureFeeBasisType: ApplicantInstructorLectureFeeBasisType | null
  instructorFeeGrade: string
  lectureFeeMeasure: string
  lectureFeeAmount: string
  /** null = 알림 발송 미선택 — 승인할 수 없다 */
  notifyTiming: PermissionModalNotifyTiming | null
  manualNotifyAt: Dayjs | null
  feePolicyContext?: InstructorApplicationFeePolicyContext
}): boolean {
  if (params.lectureFeeBasisType == null || params.notifyTiming == null) return false

  if (params.notifyTiming === 'manual' && !isFutureNotificationTime(params.manualNotifyAt)) {
    return false
  }

  if (!resolveInstructorFeeGradeCode(params.instructorFeeGrade)) {
    return false
  }

  if (params.lectureFeeBasisType === 'program') {
    return (
      resolveProgramBasisFeePolicyFromWageRows(
        params.instructorFeeGrade,
        params.feePolicyContext?.programWageGradeRows
      ) != null
    )
  }

  const measure = params.lectureFeeMeasure.trim()
  const amount = parseLectureFeeAmountDigits(params.lectureFeeAmount)
  return measure.length > 0 && amount.length > 0
}

export function buildInstructorFeeApprovalConfirmDetail(params: {
  lectureFeeBasisType: ApplicantInstructorLectureFeeBasisType
  instructorFeeGrade: string
  lectureFeeMeasure: string
  lectureFeeAmount: string
  notifyTiming: PermissionModalNotifyTiming
  manualNotifyAt: Dayjs | null
}): InstructorFeeApprovalConfirmDetail {
  const amountDigits =
    params.lectureFeeBasisType === 'program'
      ? ''
      : parseLectureFeeAmountDigits(params.lectureFeeAmount)
  const measure = params.lectureFeeBasisType === 'program' ? '' : params.lectureFeeMeasure.trim()

  return {
    lectureFeeBasisType: params.lectureFeeBasisType,
    instructorFeeGrade: params.instructorFeeGrade,
    instructorFeeGradeLabel:
      params.lectureFeeBasisType === 'program' ? params.instructorFeeGrade : null,
    lectureFeeMeasure: params.lectureFeeBasisType === 'program' ? null : measure || null,
    lectureFeeAmount: params.lectureFeeBasisType === 'program' ? null : amountDigits || null,
    lectureFeeBasisDisplay: buildLectureFeeBasisDisplay(
      params.lectureFeeBasisType,
      measure,
      amountDigits
    ),
    notifyTiming: params.notifyTiming,
    manualNotifyAt: params.notifyTiming === 'manual' ? params.manualNotifyAt : null,
  }
}

export function useInstructorFeeApprovalModal(params: {
  open: boolean
  instructorFeeGradeLabel?: string
  feePolicyContext?: InstructorApplicationFeePolicyContext
  /** true면 알림 발송 항목이 없어 고를 수 없으므로 「즉시」로 둔다. 기본 false — 미선택으로 연다 */
  hideNotifyTiming?: boolean
}) {
  const {
    open,
    instructorFeeGradeLabel,
    feePolicyContext,
    hideNotifyTiming = false,
  } = params
  const initialNotifyTiming: PermissionModalNotifyTiming | null = hideNotifyTiming
    ? 'immediate'
    : null

  const [lectureFeeBasisType, setLectureFeeBasisType] =
    useState<ApplicantInstructorLectureFeeBasisType | null>(null)
  const [instructorFeeGrade, setInstructorFeeGrade] = useState(
    INSTRUCTOR_FEE_GRADE_OPTIONS[0]!.value
  )
  const [lectureFeeMeasure, setLectureFeeMeasure] = useState('')
  const [lectureFeeAmount, setLectureFeeAmount] = useState('')
  const [notifyTiming, setNotifyTiming] = useState<PermissionModalNotifyTiming | null>(
    initialNotifyTiming
  )
  const [manualNotifyAt, setManualNotifyAt] = useState<Dayjs | null>(null)
  const [dateTimePickerOpen, setDateTimePickerOpen] = useState(false)
  const [notifyError, setNotifyError] = useState('')

  const manualRadioAnchorRef = useRef<HTMLSpanElement>(null)
  const modalContentRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    setLectureFeeBasisType(null)
    setInstructorFeeGrade(resolveDefaultInstructorFeeGrade(instructorFeeGradeLabel))
    setLectureFeeMeasure('')
    setLectureFeeAmount('')
    setNotifyTiming(initialNotifyTiming)
    setManualNotifyAt(null)
    setDateTimePickerOpen(false)
    setNotifyError('')
  }, [open, instructorFeeGradeLabel, initialNotifyTiming])

  const showAmountFields =
    lectureFeeBasisType === 'special_lecture' || lectureFeeBasisType === 'other_labor'

  const canConfirm = useMemo(
    () =>
      canConfirmInstructorFeeApproval({
        lectureFeeBasisType,
        instructorFeeGrade,
        lectureFeeMeasure,
        lectureFeeAmount,
        notifyTiming,
        manualNotifyAt,
        feePolicyContext,
      }),
    [
      lectureFeeBasisType,
      instructorFeeGrade,
      lectureFeeMeasure,
      lectureFeeAmount,
      notifyTiming,
      manualNotifyAt,
      feePolicyContext,
    ]
  )

  const handleLectureFeeBasisTypeChange = useCallback(
    (next: ApplicantInstructorLectureFeeBasisType) => {
      setLectureFeeBasisType(next)
      if (next === 'program') {
        setInstructorFeeGrade(resolveDefaultInstructorFeeGrade(instructorFeeGradeLabel))
      } else if (next === 'special_lecture' || next === 'other_labor') {
        setLectureFeeMeasure('')
      }
    },
    [instructorFeeGradeLabel]
  )

  const handleNotifyTimingChange = useCallback((next: PermissionModalNotifyTiming) => {
    setNotifyTiming(next)
    setNotifyError('')
    if (next === 'manual') {
      setManualNotifyAt(getDefaultManualNotifyAt())
      setDateTimePickerOpen(true)
    } else {
      setDateTimePickerOpen(false)
    }
  }, [])

  /** 고른 시점을 더 쓸 수 없을 때 팝업을 처음 연 상태로 되돌린다 */
  const resetNotifyTiming = useCallback(() => {
    setNotifyTiming(initialNotifyTiming)
    setNotifyError('')
    setDateTimePickerOpen(false)
  }, [initialNotifyTiming])

  const buildConfirmDetail = useCallback((): InstructorFeeApprovalConfirmDetail | null => {
    if (
      lectureFeeBasisType == null ||
      notifyTiming == null ||
      !canConfirmInstructorFeeApproval({
        lectureFeeBasisType,
        instructorFeeGrade,
        lectureFeeMeasure,
        lectureFeeAmount,
        notifyTiming,
        manualNotifyAt,
        feePolicyContext,
      })
    ) {
      if (notifyTiming === 'manual') {
        if (!manualNotifyAt) {
          setNotifyError('알림 발송 일시를 설정해 주세요.')
        } else if (!isFutureNotificationTime(manualNotifyAt)) {
          setNotifyError('현재 시각보다 최소 1분 이후의 시간을 선택해 주세요.')
        }
      }
      return null
    }

    setNotifyError('')
    return buildInstructorFeeApprovalConfirmDetail({
      lectureFeeBasisType,
      instructorFeeGrade,
      lectureFeeMeasure,
      lectureFeeAmount,
      notifyTiming,
      manualNotifyAt,
    })
  }, [
    lectureFeeBasisType,
    instructorFeeGrade,
    lectureFeeMeasure,
    lectureFeeAmount,
    notifyTiming,
    manualNotifyAt,
  ])

  return {
    lectureFeeBasisType,
    instructorFeeGrade,
    lectureFeeMeasure,
    lectureFeeAmount,
    notifyTiming,
    manualNotifyAt,
    dateTimePickerOpen,
    notifyError,
    manualRadioAnchorRef,
    modalContentRef,
    showAmountFields,
    canConfirm,
    setLectureFeeMeasure,
    setLectureFeeAmount,
    setManualNotifyAt,
    setDateTimePickerOpen,
    setNotifyError,
    handleLectureFeeBasisTypeChange,
    handleNotifyTimingChange,
    resetNotifyTiming,
    buildConfirmDetail,
  }
}
