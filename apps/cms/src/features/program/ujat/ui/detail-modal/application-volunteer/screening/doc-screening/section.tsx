import { useCallback, useMemo, useRef, type MouseEvent } from 'react'
import { Spin } from 'antd'
import { FilterTableLayout } from '@/shared/components/filter-table-layout'
import {
  FilterTableToolbarButton,
} from '@/shared/ui'
import type { UjatVolunteerRecruitHalf } from '@/features/program/ujat/model/ujat-volunteer-screening-constants'
import { UJAT_ESSAY_COLUMN_DEFAULT_WIDTHS } from '@/features/program/ujat/model/ujat-volunteer-screening-constants'
import type { UjatVolunteerApplicantRow } from '@/features/program/ujat/model/ujat-volunteer-applicant'
import { buildUjatVolunteerDocScreeningFilterFields } from './filter-fields'
import { useUjatEducationRegions } from '@/features/program/ujat/hooks/use-ujat-education-regions'
import { computeDocScreeningTableScrollX } from './columns'
import { useUjatVolunteerDocScreening } from './use-list'
import { useApplicantDetail, type ApplicantDetailMetaChangeHandler } from '../applicant/use-detail'
import { ApplicantDetailView } from '../applicant/detail-view'
import { useGatedInfiniteScroll } from '@/shared/hooks/use-gated-infinite-scroll'
import './section.css'
import '@/features/program/shared/ui/program-detail/applicant-list/applicants-detail.css'
import { CmsDataTable } from '@/shared/ui/cms-data-table'
import { UjatVolunteerDocumentResultModal } from './document-result-modal'
import { GeneralVolunteerDocumentCancelApprovalModal } from '@/features/program/general/ui/detail-modal/applications/volunteer-screening/general-volunteer-document-cancel-approval-modal'
import { GeneralVolunteerDocumentCancelRejectModal } from '@/features/program/general/ui/detail-modal/applications/volunteer-screening/general-volunteer-document-cancel-reject-modal'

const TABLE_SCROLL_X = computeDocScreeningTableScrollX(UJAT_ESSAY_COLUMN_DEFAULT_WIDTHS)

export interface DocScreeningSectionProps {
  programId: string
  half: UjatVolunteerRecruitHalf
  onRegisterApplicantCloseHandler?: (fn: (() => boolean) | null) => void
  onVolunteerApplicantDetailMetaChange?: ApplicantDetailMetaChangeHandler
}

export function DocScreeningSection({
  programId,
  half,
  onRegisterApplicantCloseHandler,
  onVolunteerApplicantDetailMetaChange,
}: DocScreeningSectionProps) {
  const tableWrapRef = useRef<HTMLDivElement>(null)
  const { regions: educationRegions } = useUjatEducationRegions()
  const filterFields = useMemo(
    () => buildUjatVolunteerDocScreeningFilterFields(educationRegions),
    [educationRegions]
  )

  const {
    list,
    pendingFilters,
    handleFilterChange,
    handleSearch,
    tableData,
    columns,
    selectedRowKeys,
    setSelectedRowKeys,
    handleBulkReject,
    handleBulkApprove,
    excelExport,
    approveModalVolunteer,
    rejectModalVolunteer,
    bulkApproveOpen,
    bulkRejectOpen,
    openApproveModal,
    openRejectModal,
    closeApproveModal,
    closeRejectModal,
    closeBulkApproveModal,
    closeBulkRejectModal,
    handleApproveModalConfirm,
    handleRejectModalConfirm,
    handleBulkApproveConfirm,
    handleBulkRejectConfirm,
    cancelApprovalTarget,
    cancelRejectTarget,
    openCancelApprovalModal,
    openCancelRejectModal,
    closeCancelApprovalModal,
    closeCancelRejectModal,
    handleCancelApprovalConfirm,
    handleCancelRejectConfirm,
    count,
    openManagerDropdown,
    setOpenManagerDropdown,
    onManagerAEvaluationChange,
    onManagerBEvaluationChange,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    infiniteScrollResetKey,
  } = useUjatVolunteerDocScreening({
    programId,
    half,
  })
  const { sentinelRef: loadMoreRef } = useGatedInfiniteScroll({
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
    resetKey: infiniteScrollResetKey,
  })

  const { selectedApplicant, openApplicantDetail, handleDocumentReject, handleDocumentApprove } =
    useApplicantDetail({
      programId,
      half,
      list,
      detailVariant: 'doc_screening',
      onRegisterApplicantCloseHandler,
      onVolunteerApplicantDetailMetaChange,
      onRequestDocumentApprove: openApproveModal,
      onRequestDocumentReject: openRejectModal,
    })

  const handleRowClick = useCallback(
    (record: UjatVolunteerApplicantRow, e: MouseEvent) => {
      const target = e.target as HTMLElement
      if (
        target.closest('.ant-table-selection-column') ||
        target.closest('.ant-checkbox-wrapper') ||
        target.closest('.status-dropdown-cell__status-trigger') ||
        target.closest('.react-resizable-handle')
      ) {
        return
      }
      openApplicantDetail(record)
    },
    [openApplicantDetail]
  )

  const documentResultModals = (
    <>
      <UjatVolunteerDocumentResultModal
        open={approveModalVolunteer != null}
        action="approve"
        variant="single"
        volunteerName={approveModalVolunteer?.name ?? ''}
        onCancel={closeApproveModal}
        onConfirm={handleApproveModalConfirm}
      />
      <UjatVolunteerDocumentResultModal
        open={rejectModalVolunteer != null}
        action="reject"
        variant="single"
        volunteerName={rejectModalVolunteer?.name ?? ''}
        onCancel={closeRejectModal}
        onConfirm={handleRejectModalConfirm}
      />
      <UjatVolunteerDocumentResultModal
        open={bulkApproveOpen}
        action="approve"
        variant="bulk"
        selectionCount={selectedRowKeys.length}
        onCancel={closeBulkApproveModal}
        onConfirm={handleBulkApproveConfirm}
      />
      <UjatVolunteerDocumentResultModal
        open={bulkRejectOpen}
        action="reject"
        variant="bulk"
        selectionCount={selectedRowKeys.length}
        onCancel={closeBulkRejectModal}
        onConfirm={handleBulkRejectConfirm}
      />
      <GeneralVolunteerDocumentCancelApprovalModal
        open={cancelApprovalTarget != null}
        volunteer={cancelApprovalTarget}
        onCancel={closeCancelApprovalModal}
        onConfirm={payload => {
          void handleCancelApprovalConfirm(payload)
        }}
      />
      <GeneralVolunteerDocumentCancelRejectModal
        open={cancelRejectTarget != null}
        copyPreset="document"
        volunteer={cancelRejectTarget}
        onCancel={closeCancelRejectModal}
        onConfirm={payload => {
          void handleCancelRejectConfirm(payload)
        }}
      />
    </>
  )

  if (selectedApplicant) {
    return (
      <>
        {documentResultModals}
        <ApplicantDetailView
          variant="doc_screening"
          applicant={selectedApplicant}
          onDocumentReject={handleDocumentReject}
          onDocumentApprove={handleDocumentApprove}
          onCancelDocumentApproval={() => openCancelApprovalModal(selectedApplicant)}
          onCancelDocumentRejection={() => openCancelRejectModal(selectedApplicant)}
          openManagerDropdown={openManagerDropdown}
          setOpenManagerDropdown={setOpenManagerDropdown}
          onManagerAEvaluationChange={onManagerAEvaluationChange}
          onManagerBEvaluationChange={onManagerBEvaluationChange}
        />
      </>
    )
  }

  return (
    <>
      {documentResultModals}
      <div className="ujat-volunteer-doc-screening applicant-details">
        <FilterTableLayout
          bordered={false}
          fields={filterFields}
          filters={pendingFilters}
          onFilterChange={handleFilterChange}
          onSearch={handleSearch}
          title="봉사자 신청 목록"
          description={`총 ${count.toLocaleString()}건`}
          actions={
            <div className="ujat-volunteer-doc-screening__actions program-application-list-toolbar">
              <>
              <FilterTableToolbarButton
                type="button"
                variant="delete"
                onClick={handleBulkReject} >
                선택 반려
              </FilterTableToolbarButton>
              <FilterTableToolbarButton
                type="button"
                variant="secondary"
                onClick={handleBulkApprove} >
                선택 승인
              </FilterTableToolbarButton>
                </>
            </div>
          }
          excelExport={excelExport}
        >
          <div ref={tableWrapRef} className="ujat-volunteer-doc-screening__table-wrap">
            <CmsDataTable<UjatVolunteerApplicantRow>
              rowKey="id"
              className="cms-data-table ujat-volunteer-doc-screening__table clickable-table"
              columns={columns}
              dataSource={tableData}
              pagination={false}
              tableLayout="fixed"
              scroll={{ x: TABLE_SCROLL_X }}
              rowSelection={{
                fixed: true,
                selectedRowKeys,
                onChange: keys => setSelectedRowKeys(keys),
              }}
              onRow={record => ({
                onClick: e => handleRowClick(record, e),
                style: { cursor: 'pointer' },
              })}
            />
            <div ref={loadMoreRef} aria-hidden={!isFetchingNextPage} style={{ minHeight: 1 }}>
              {isFetchingNextPage ? <Spin size="small" /> : null}
            </div>
          </div>
        </FilterTableLayout>
      </div>
    </>
  )
}
