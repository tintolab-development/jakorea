import { useCallback, useEffect, useMemo, useState } from 'react'
import { ContentModal, CmsButton } from '@/shared/ui'
import { CmsSelect } from '@/shared/ui/cms-select'
import { CmsRadio } from '@/shared/ui/cms-radio'
import {
  buildActivityWithdrawGeneratedReason,
  buildActivityWithdrawGuideDescription,
  type ActivityWithdrawGuideSubjectKind,
  type ActivityWithdrawScheduleOption,
} from '@/features/program/shared/lib/activity-withdraw-schedule'
import type { ApplicationGiveUpRequestFaultParty } from '@/shared/api/generated/dashboard/schemas/applicationGiveUpRequestFaultParty'
import { ApplicationGiveUpRequestFaultParty as FaultParty } from '@/shared/api/generated/dashboard/schemas/applicationGiveUpRequestFaultParty'
import './activity-withdraw-schedule-modal.css'

const MODAL_Z_INDEX = 1100

export type ActivityWithdrawScheduleModalPayload = {
  stopSessionKey: string
  stopScheduleLabel: string
  reason: string
  faultParty: ApplicationGiveUpRequestFaultParty
}

export type ActivityWithdrawScheduleModalProps = {
  open: boolean
  scheduleOptions: ReadonlyArray<ActivityWithdrawScheduleOption>
  onCancel: () => void
  onConfirm: (payload: ActivityWithdrawScheduleModalPayload) => void | Promise<void>
  /** 확인 API 진행 중 — 중복 제출·취소 차단 */
  confirming?: boolean
  /** 본문 `[이름] 님의` / `[기관명]의` */
  subjectName?: string
  subjectKind?: ActivityWithdrawGuideSubjectKind
  zIndex?: number
}

export function ActivityWithdrawScheduleModal({
  open,
  scheduleOptions,
  onCancel,
  onConfirm,
  confirming = false,
  subjectName = '',
  subjectKind = 'person',
  zIndex = MODAL_Z_INDEX,
}: ActivityWithdrawScheduleModalProps) {
  const [stopSessionKey, setStopSessionKey] = useState<string | undefined>(undefined)
  /** undefined = 미선택(기본) — 고르기 전에는 확인할 수 없다 */
  const [faultParty, setFaultParty] = useState<ApplicationGiveUpRequestFaultParty | undefined>(
    undefined
  )

  useEffect(() => {
    if (!open) return
    setStopSessionKey(undefined)
    setFaultParty(undefined)
  }, [open])

  const hasScheduleOptions = scheduleOptions.length > 0

  const selectedOption = useMemo(
    () => scheduleOptions.find(option => option.value === stopSessionKey),
    [scheduleOptions, stopSessionKey]
  )

  const canConfirm =
    selectedOption != null && hasScheduleOptions && faultParty != null && !confirming

  const handleCancel = useCallback(() => {
    if (confirming) return
    setStopSessionKey(undefined)
    onCancel()
  }, [confirming, onCancel])

  const handleConfirm = useCallback(() => {
    if (!selectedOption || faultParty == null || confirming) return
    void onConfirm({
      stopSessionKey: selectedOption.value,
      stopScheduleLabel: selectedOption.label,
      reason: buildActivityWithdrawGeneratedReason(selectedOption.label),
      faultParty,
    })
  }, [confirming, faultParty, onConfirm, selectedOption])

  const footer = (
    <div className="activity-withdraw-schedule-modal__footer">
      <CmsButton
        variant="secondary"
        size="h40"
        type="button"
        disabled={confirming}
        onClick={handleCancel}
      >
        취소
      </CmsButton>
      <CmsButton
        variant="primary"
        size="h40"
        type="button"
        disabled={!canConfirm}
        onClick={handleConfirm}
      >
        활동 포기
      </CmsButton>
    </div>
  )

  return (
    <ContentModal
      open={open}
      onCancel={handleCancel}
      title="활동 포기 안내"
      width={600}
      zIndex={zIndex}
      className="activity-withdraw-schedule-modal"
      wrapClassName="activity-withdraw-schedule-modal-wrap"
      footer={footer}
      description={buildActivityWithdrawGuideDescription(subjectName, subjectKind)}
    >
      <div className="activity-withdraw-schedule-modal__form">
        <CmsSelect
          label="교육 일정"
          required
          inputSize="medium"
          width="100%"
          withAllOption={false}
          placeholder="활동 포기 처리할 일정을 선택해 주세요"
          value={stopSessionKey}
          disabled={!hasScheduleOptions || confirming}
          onChange={value => setStopSessionKey(value == null ? undefined : String(value))}
          options={[...scheduleOptions]}
        />
        <CmsRadio.Group
          label="귀책 사유"
          required
          size="medium"
          value={faultParty}
          disabled={confirming}
          onChange={event => {
            const next = event.target.value
            if (next !== FaultParty.USER && next !== FaultParty.ADMIN) return
            setFaultParty(next)
          }}
        >
          <CmsRadio value={FaultParty.USER} size="medium">
            사용자 귀책
          </CmsRadio>
          <CmsRadio value={FaultParty.ADMIN} size="medium">
            관리자 귀책
          </CmsRadio>
        </CmsRadio.Group>
      </div>
    </ContentModal>
  )
}
