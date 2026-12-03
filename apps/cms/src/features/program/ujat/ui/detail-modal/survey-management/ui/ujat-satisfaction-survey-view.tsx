import type { RefObject } from 'react'
import { CmsButton } from '@/shared/ui/cms-button'
import { CmsSelect } from '@/shared/ui/cms-select'
import { CmsTextTabs } from '@/shared/ui/cms-text-tabs'
import type {
  SurveyProgressStatus,
  SurveyResultQuestionSummary,
} from '@/features/program/shared/lib/survey-management/survey-management-types'
import {
  UJAT_SATISFACTION_ACTION_LABELS,
  UJAT_SATISFACTION_EMPTY_COPY,
  UJAT_SATISFACTION_NO_RESPONSE_COPY,
} from '../lib/ujat-survey-copy'
import {
  getSatisfactionAudienceTabs,
  getSatisfactionNoResponseTitle,
  type UjatRegisteredSurvey,
  type UjatSatisfactionAudienceKey,
  type UjatSatisfactionSurveyByAudience,
} from '../lib/ujat-satisfaction-survey'
import type { UjatSurveyPollRawResponse } from '@/features/program/ujat/model/ujat-survey-poll'
import { UjatSurveyEmptyState } from './ujat-survey-empty-state'
import { UjatSurveyNoResponseState } from './ujat-survey-no-response-state'
import { UjatSurveyPollResultsView } from './ujat-survey-poll-results-view'
import { UjatSurveyRegisteredActions } from './ujat-survey-registered-actions'

export type UjatSatisfactionSurveyViewProps = {
  surveysByAudience: UjatSatisfactionSurveyByAudience
  activeAudience: UjatSatisfactionAudienceKey
  onAudienceChange: (audience: UjatSatisfactionAudienceKey) => void
  onRegisterClick: () => void
  onShareClick: () => void
  onDeleteClick: () => void
  onOpenTemplatePreview: () => void
  onDownloadClick: () => void
  resultsExportRef?: RefObject<HTMLDivElement | null>
  resultsResponses?: UjatSurveyPollRawResponse[]
  /** 결과 문항 구성을 바인딩 version으로 조회(템플릿 목록 미조회 — 뷰어 403 방지) */
  resultsTemplateVersionId?: number
  audienceTabs?: readonly { key: UjatSatisfactionAudienceKey; label: string }[]
  /** 결과 요약 문항(전체 일정 합산 시 일정별 summary를 더한 값) */
  resultsQuestionSummaries?: SurveyResultQuestionSummary[] | null
  /** 일정별 진행 — 결과 위 일정 선택(「전체 일정 (결과 합산)」 포함). 일반 프로그램과 같은 규칙 */
  scheduleTabs?: ReadonlyArray<{ key: string; label: string }>
  activeScheduleKey?: string
  onScheduleTabChange?: (key: string) => void
  /** 상단 액션 버튼 기준 상태. 일정별 진행은 진행 전이어도 다운로드·양식 보기·공유를 둔다 */
  headerActionsStatus?: SurveyProgressStatus
  noResponseTitle?: string
  showNoResponsePreviewButton?: boolean
  showNoResponseDeleteButton?: boolean
}

export function UjatSatisfactionSurveyView({
  surveysByAudience,
  activeAudience,
  onAudienceChange,
  onRegisterClick,
  onShareClick,
  onDeleteClick,
  onOpenTemplatePreview,
  onDownloadClick,
  resultsExportRef,
  resultsResponses,
  audienceTabs: audienceTabsProp,
  resultsTemplateVersionId,
  resultsQuestionSummaries,
  scheduleTabs,
  activeScheduleKey,
  onScheduleTabChange,
  headerActionsStatus,
  noResponseTitle,
  showNoResponsePreviewButton = true,
  showNoResponseDeleteButton = true,
}: UjatSatisfactionSurveyViewProps) {
  const audienceTabs = audienceTabsProp ?? getSatisfactionAudienceTabs()
  const activeSurvey: UjatRegisteredSurvey | undefined = surveysByAudience[activeAudience]

  const trailingActions =
    activeSurvey != null ? (
      <UjatSurveyRegisteredActions
        survey={
          headerActionsStatus != null
            ? { ...activeSurvey, status: headerActionsStatus }
            : activeSurvey
        }
        labels={UJAT_SATISFACTION_ACTION_LABELS}
        layout="satisfaction"
        showAddButton={false}
        onShareClick={onShareClick}
        onOpenTemplatePreview={onOpenTemplatePreview}
        onDownloadClick={onDownloadClick}
      />
    ) : null

  if (activeSurvey == null) {
    return (
      <div className="program-detail-fullpage-modal__info-tab ujat-satisfaction-survey">
        <CmsTextTabs
          className="ujat-survey-registered__tabs"
          variant="list"
          activeKey={activeAudience}
          onChange={key => onAudienceChange(key as UjatSatisfactionAudienceKey)}
          items={audienceTabs.map(tab => ({ key: tab.key, label: tab.label }))}
          trailing={
            // 시안 4082:115365(14931:808787) — 등록 전에도 탭 오른쪽 「만족도조사 공유」(h44)
            <div className="survey-management-registered-actions survey-management-registered-actions--satisfaction">
              <CmsButton
                className="survey-management-registered-actions__share-button"
                onClick={onShareClick}
              >
                {UJAT_SATISFACTION_ACTION_LABELS.share}
              </CmsButton>
            </div>
          }
        />
        <UjatSurveyEmptyState
          title={UJAT_SATISFACTION_EMPTY_COPY.title}
          description={UJAT_SATISFACTION_EMPTY_COPY.description}
          secondaryDescription={UJAT_SATISFACTION_EMPTY_COPY.secondaryDescription}
          registerButtonLabel={UJAT_SATISFACTION_EMPTY_COPY.registerButton}
          showRegisterButton
          embedded
          onRegisterClick={onRegisterClick}
        />
      </div>
    )
  }

  return (
    <div className="program-detail-fullpage-modal__info-tab ujat-survey-registered ujat-satisfaction-survey">
      <CmsTextTabs
        className="ujat-survey-registered__tabs"
        variant="list"
        activeKey={activeAudience}
        onChange={key => onAudienceChange(key as UjatSatisfactionAudienceKey)}
        items={audienceTabs.map(tab => ({ key: tab.key, label: tab.label }))}
        trailing={trailingActions}
      />
      <div className="survey-management-satisfaction__body">
        {scheduleTabs != null && scheduleTabs.length > 1 && onScheduleTabChange != null ? (
          <CmsSelect
            className="survey-management-satisfaction__schedule-select survey-management-satisfaction__schedule-select--inline"
            width={240}
            withAllOption={false}
            allowClear={false}
            options={scheduleTabs.map(tab => ({ label: tab.label, value: tab.key }))}
            value={activeScheduleKey ?? scheduleTabs[0]?.key}
            onChange={value => onScheduleTabChange(String(value ?? ''))}
          />
        ) : null}
        {activeSurvey.status === 'before_start' ? (
          <UjatSurveyNoResponseState
            title={noResponseTitle ?? getSatisfactionNoResponseTitle(activeAudience)}
            description={UJAT_SATISFACTION_NO_RESPONSE_COPY.description}
            deleteButtonLabel={UJAT_SATISFACTION_NO_RESPONSE_COPY.deleteButton}
            previewButtonLabel={UJAT_SATISFACTION_NO_RESPONSE_COPY.previewButton}
            canDelete={activeSurvey.status === 'before_start'}
            showPreviewButton={showNoResponsePreviewButton}
            showDeleteButton={showNoResponseDeleteButton}
            embedded
            onDeleteClick={onDeleteClick}
            onOpenTemplatePreview={onOpenTemplatePreview}
          />
        ) : null}
        {activeSurvey.status === 'before_start' &&
        headerActionsStatus != null &&
        resultsExportRef ? (
          // 일정별 진행은 진행 전에도 상단 다운로드가 열려 있다. PDF 캡처용 빈 결과를 화면 밖에 그린다.
          <div
            ref={resultsExportRef}
            className="satisfaction-survey-view__offscreen-results"
            aria-hidden="true"
          >
            <UjatSurveyPollResultsView
              templateId={activeSurvey.templateId}
              templateVersionId={resultsTemplateVersionId}
              responseCount={activeSurvey.responseCount}
              participantTotal={activeSurvey.participantTotal}
              responses={resultsResponses}
              questionSummaries={resultsQuestionSummaries}
              pdfTitle="만족도조사 결과"
            />
          </div>
        ) : null}
        {activeSurvey.status === 'before_start' ? null : (
          <div ref={resultsExportRef}>
            <UjatSurveyPollResultsView
              templateId={activeSurvey.templateId}
              templateVersionId={resultsTemplateVersionId}
              responseCount={activeSurvey.responseCount}
              participantTotal={activeSurvey.participantTotal}
              responses={resultsResponses}
              questionSummaries={resultsQuestionSummaries}
              pdfTitle="만족도조사 결과"
            />
          </div>
        )}
      </div>
    </div>
  )
}
