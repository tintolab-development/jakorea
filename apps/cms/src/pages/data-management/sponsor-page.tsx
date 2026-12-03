import { useCallback, useMemo, useRef, useState, type Key } from 'react'
import type { CSSProperties, MouseEvent } from 'react'
import { Typography } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import dayjs from 'dayjs'
import { useSearchParams } from 'react-router-dom'
import { useNavigateToAncestor } from '@/shared/hooks/use-history-ancestor-navigation'
import { getDataManagementApiErrorMessage } from '@/features/data-management/api/get-data-management-api-error'
import { isDataManagementListLoading } from '@/features/data-management/lib/is-list-query-loading'
import { serializeSponsorListFilters } from '@/features/sponsor/api/sponsor-filter-params'
import { useSponsorListQuery } from '@/features/sponsor/hooks/use-sponsor-list-query'
import { useGatedInfiniteScroll } from '@/shared/hooks/use-gated-infinite-scroll'
import { useSponsorMutations } from '@/features/sponsor/hooks/use-sponsor-mutations'
import {
  SponsorLogoRegistrationError,
  SponsorCreationUnconfirmedError,
  sponsorCreateAttemptKey,
} from '@/features/sponsor/api/admin-sponsors-service'
import { CmsDataTable } from '@/shared/ui/cms-data-table'
import {
  donationAmountColumnWidth,
  formatDonationAmount,
  sponsorListTableMinWidth,
} from '@/features/sponsor/lib/donation-amount-column-width'
import type { SponsorSponsorshipStatus } from '@/types/domain'
import { sponsorManagementFilterFields } from '@/features/sponsor/model/sponsor-management-filter-fields'
import { sponsorManagementTablePageConfig } from '@/features/sponsor/model/sponsor-management-table.config'
import type {
  SponsorManagementRow,
  SponsorRegisterPayload,
} from '@/features/sponsor/model/sponsor-management.types'
import {
  SPONSOR_STATUS_CELL_CLASSNAME,
  SponsorSponsorshipStatusCell,
} from '@/features/sponsor/ui/sponsor-sponsorship-status-cell'
import { FilterTableLayout } from '@/shared/components/filter-table-layout'
import { useTablePage } from '@/shared/components/table-system/model/use-table-page'
import { EMPTY_TABLE_PAGE_CONTEXT } from '@/shared/components/table-system/model/use-table-page'
import { CMS_TABLE_NO_COL_CLASS, TABLE_COLUMN_WIDTHS } from '@/shared/constants/table'
import './sponsor-page.css'
import { canPerformWriteAction } from '@/shared/utils/permissions'
import { useAuthStore } from '@/features/auth/model/auth-store'
import {
  ActionResultModal,
  buildDeleteCompletedMessageBulk,
  buildDeleteCompletedMessageSingle,
  buildDeleteCompletedTitle,
  showRegisterCompletedAlert,
  useCmsAlert,
  FilterTableToolbarButton,
} from '@/shared/ui'
import { SponsorDeleteBlockedModal } from '@/features/sponsor/ui/modal/sponsor-delete-blocked-modal'
import { SponsorDeleteModal } from '@/features/sponsor/ui/modal/sponsor-delete-modal'
import { SponsorRegisterModal } from '@/features/sponsor/ui/modal/sponsor-register-modal'
import { SponsorDetailFullPageModal } from '@/features/sponsor/ui/sponsor-detail-fullpage-modal'
import {
  SPONSOR_DETAIL_RETURN_TO_PARAM,
  sanitizeInternalReturnTo,
} from '@/features/sponsor/lib/sponsor-detail-page-url'
import { resolveSelectedSponsorRows } from '@/features/sponsor/lib/resolve-selected-rows'
import { NO_SELECTION_ALERT } from '@/shared/constants/no-selection-alert'
import { getSponsorSponsorshipStatusTag } from '@/shared/lib/status-tag-specs'

const ORG_LABEL: Record<NonNullable<SponsorManagementRow['organizationKind']>, string> = {
  corporate: '기업',
  foundation: '재단' }

function formatProgramCount(count: number): string {
  return `${count.toLocaleString('ko-KR')}건`
}

function formatBeneficiaryCount(count: number): string {
  return `${count.toLocaleString('ko-KR')}명`
}

export default function SponsorPage() {
  const { user } = useAuthStore()
  const canWrite = canPerformWriteAction(user)
  const { showAlert } = useCmsAlert()
  const [searchParams, setSearchParams] = useSearchParams()

  const listFilterKey = serializeSponsorListFilters(searchParams)
  const {
    rows,
    totalElements,
    isLoading: isListLoading,
    isFetching: isListFetching,
    isError: isListError,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  } = useSponsorListQuery(searchParams, true)
  const isInitialListLoading = isDataManagementListLoading({
    data: isListLoading ? undefined : rows,
    isError: isListError,
    isPending: isListLoading,
  })
  const { createMutation, deleteMutation, bulkDeleteMutation, updateStatusMutation } = useSponsorMutations()

  const { sentinelRef: loadMoreRef } = useGatedInfiniteScroll({
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
    resetKey: listFilterKey,
  })

  const {
    pendingFilters,
    applySearch: handleSearch,
    handleFilterChange,
    tableData,
    hasActiveFilters,
  } = useTablePage(sponsorManagementTablePageConfig, {
    data: rows,
    searchParams,
    setSearchParams,
    context: EMPTY_TABLE_PAGE_CONTEXT })

  const [selectedRowKeys, setSelectedRowKeys] = useState<Key[]>([])
  const [selectedRowsSnapshot, setSelectedRowsSnapshot] = useState<SponsorManagementRow[]>([])
  const [bulkSponsorDeleteModalOpen, setBulkSponsorDeleteModalOpen] = useState(false)
  const [bulkSponsorDeleteBlockedOpen, setBulkSponsorDeleteBlockedOpen] = useState(false)
  const [registerModalOpen, setRegisterModalOpen] = useState(false)
  const registerInFlight = useRef(false)
  const unconfirmedCreateAttempts = useRef(new Set<string>())
  const [actionResultModalOpen, setActionResultModalOpen] = useState(false)
  const [actionResultTitle, setActionResultTitle] = useState('')
  const [actionResultMessage, setActionResultMessage] = useState('')

  const sponsorIdFromUrl = searchParams.get('sponsorId') ?? ''
  const sponsorRowForDetail = useMemo((): SponsorManagementRow | null => {
    if (!sponsorIdFromUrl) return null
    return (
      rows.find(r => r.id === sponsorIdFromUrl) ?? {
        id: sponsorIdFromUrl,
        name: '',
        createdAt: '',
        updatedAt: '',
        programCount: 0,
        totalDonationAmount: 0,
        totalBeneficiaryCount: 0,
      }
    )
  }, [rows, sponsorIdFromUrl])
  const sponsorDetailOpen = Boolean(sponsorIdFromUrl)

  const { toTarget: navigateToAncestorTarget, toSearch: navigateToAncestorSearch } =
    useNavigateToAncestor()

  /** 닫기 — 복귀 URL·목록 엔트리가 history에 있으면 뒤로, 없으면 replace (push 하지 않음) */
  const closeSponsorDetail = useCallback(() => {
    const returnTo = sanitizeInternalReturnTo(searchParams.get(SPONSOR_DETAIL_RETURN_TO_PARAM))
    if (returnTo) {
      const url = new URL(returnTo, window.location.origin)
      navigateToAncestorTarget({ pathname: url.pathname, search: url.search })
      return
    }
    navigateToAncestorSearch(prev => {
      const next = new URLSearchParams(prev)
      next.delete('sponsorId')
      next.delete('sponsorLnb')
      next.delete(SPONSOR_DETAIL_RETURN_TO_PARAM)
      return next
    })
  }, [navigateToAncestorSearch, navigateToAncestorTarget, searchParams])

  const handleDeleteSponsor = useCallback(
    async (sponsorId: string) => {
      if (!canWrite) return
      const row = rows.find(r => String(r.id) === String(sponsorId))
      const displayName = row?.name?.trim() ?? ''
      try {
        await deleteMutation.mutateAsync(String(sponsorId))
        closeSponsorDetail()
        setSelectedRowKeys(prev => prev.filter(key => String(key) !== String(sponsorId)))
        setSelectedRowsSnapshot(prev => prev.filter(item => String(item.id) !== String(sponsorId)))
        setActionResultTitle(buildDeleteCompletedTitle('후원사'))
        setActionResultMessage(buildDeleteCompletedMessageSingle(displayName, '후원사'))
        setActionResultModalOpen(true)
      } catch (error) {
        console.debug(
          'sponsorPage delete failed',
          getDataManagementApiErrorMessage(error, '삭제에 실패했습니다.')
        )
      }
    },
    [canWrite, closeSponsorDetail, deleteMutation, rows]
  )

  const selectedSponsors = useMemo(
    () => resolveSelectedSponsorRows(rows, selectedRowKeys, selectedRowsSnapshot),
    [rows, selectedRowKeys, selectedRowsSnapshot]
  )

  const bulkSponsorDeleteNames = useMemo(
    () => selectedSponsors.map(sponsor => sponsor.name ?? ''),
    [selectedSponsors]
  )

  const handleBulkDelete = useCallback(() => {
    if (!canWrite) return
    if (selectedRowKeys.length === 0) {
      showAlert(NO_SELECTION_ALERT)
      return
    }
    setBulkSponsorDeleteModalOpen(true)
  }, [canWrite, selectedRowKeys.length, showAlert])

  const handleCancelBulkSponsorDelete = useCallback(() => {
    setBulkSponsorDeleteModalOpen(false)
  }, [])

  const handleCloseBulkSponsorDeleteBlocked = useCallback(() => {
    setBulkSponsorDeleteBlockedOpen(false)
  }, [])

  const handleConfirmBulkSponsorDelete = useCallback(async () => {
    if (selectedSponsors.some(s => (s.programCount ?? 0) > 0)) {
      setBulkSponsorDeleteModalOpen(false)
      setBulkSponsorDeleteBlockedOpen(true)
      return
    }
    const ids = [...new Set(selectedSponsors.map(s => String(s.id)))]
    const n = ids.length
    if (n === 0) {
      showAlert(NO_SELECTION_ALERT)
      return
    }
    try {
      await bulkDeleteMutation.mutateAsync(ids)
      setSelectedRowKeys([])
      setSelectedRowsSnapshot([])
      setBulkSponsorDeleteModalOpen(false)
      setActionResultTitle(buildDeleteCompletedTitle('후원사'))
      if (n === 1) {
        setActionResultMessage(
          buildDeleteCompletedMessageSingle(selectedSponsors[0]?.name?.trim() ?? '', '후원사')
        )
      } else {
        setActionResultMessage(buildDeleteCompletedMessageBulk(n, '개의 후원사'))
      }
      setActionResultModalOpen(true)
      if (sponsorIdFromUrl && ids.includes(String(sponsorIdFromUrl))) {
        closeSponsorDetail()
      }
    } catch (error) {
      console.debug(
        'sponsorPage bulkDelete failed',
        getDataManagementApiErrorMessage(error, '삭제에 실패했습니다.')
      )
    }
  }, [bulkDeleteMutation, closeSponsorDetail, selectedSponsors, showAlert, sponsorIdFromUrl])

  const updateSponsorshipStatus = useCallback(
    async (row: SponsorManagementRow, next: SponsorSponsorshipStatus) => {
      try {
        await updateStatusMutation.mutateAsync({
          sponsorId: row.id,
          sponsorshipStatus: next,
          existing: row,
        })
      } catch (error) {
        console.debug(
          'sponsorPage status update failed',
          getDataManagementApiErrorMessage(error, '후원 상태 변경에 실패했습니다.')
        )
      }
    },
    [updateStatusMutation]
  )

  const handleRegister = useCallback(() => {
    if (!canWrite) return
    setRegisterModalOpen(true)
  }, [canWrite])

  const handleRegisterSubmit = useCallback(
    async (payload: SponsorRegisterPayload) => {
      // The pending state is rendered asynchronously; guard same-tick duplicate clicks too.
      if (!canWrite || registerInFlight.current) return
      const attemptKey = sponsorCreateAttemptKey(payload)
      if (unconfirmedCreateAttempts.current.has(attemptKey)) {
        setRegisterModalOpen(false)
        setActionResultTitle('후원사 등록 결과 확인 필요')
        setActionResultMessage('동일한 등록 요청의 처리 결과가 확인되지 않았습니다. 목록에서 기존 후원사를 확인한 후 화면을 다시 불러와 주세요.')
        setActionResultModalOpen(true)
        return
      }
      registerInFlight.current = true
      try {
        await createMutation.mutateAsync(payload)
        setRegisterModalOpen(false)
        showRegisterCompletedAlert()
      } catch (error) {
        if (error instanceof SponsorCreationUnconfirmedError) {
          unconfirmedCreateAttempts.current.add(attemptKey)
          setRegisterModalOpen(false)
          setActionResultTitle('후원사 등록 결과 확인 필요')
          setActionResultMessage(error.message + ' 이미 등록되었을 수 있으므로 신규 등록을 다시 하지 말고 목록에서 등록 여부를 확인해 주세요.')
        } else if (error instanceof SponsorLogoRegistrationError) {
          unconfirmedCreateAttempts.current.add(attemptKey)
          // Never offer a second POST after the first create has already committed.
          setRegisterModalOpen(false)
          setActionResultTitle('후원사 등록 완료 / 로고 확인 필요')
          if (error.sponsorId) {
            const existingSponsorId = error.sponsorId
            setSearchParams(prev => {
              const next = new URLSearchParams(prev)
              next.set('sponsorId', existingSponsorId)
              next.set('sponsorLnb', 'sponsor-detail')
              return next
            })
            setActionResultMessage(
              error.message + ' 신규 등록을 다시 하지 말고 해당 후원사 상세에서 로고를 확인해 주세요.'
            )
          } else {
            setActionResultMessage(
              error.message + ' 신규 등록을 다시 하기 전에 목록에서 기존 후원사를 확인해 주세요.'
            )
          }
        } else {
          setActionResultTitle('후원사 등록 실패')
          setActionResultMessage(
            getDataManagementApiErrorMessage(error, '등록에 실패했습니다.')
          )
        }
        setActionResultModalOpen(true)
      } finally {
        registerInFlight.current = false
      }
    },
    [canWrite, createMutation, setSearchParams]
  )

  const handleRegisterModalClose = useCallback(() => {
    if (registerInFlight.current) return
    setRegisterModalOpen(false)
  }, [])

  const handleCloseActionResultModal = useCallback(() => {
    setActionResultModalOpen(false)
  }, [])

  const donationColumnWidth = useMemo(
    () => donationAmountColumnWidth(tableData.map(row => row.totalDonationAmount)),
    [tableData]
  )
  const tableMinWidth = sponsorListTableMinWidth(donationColumnWidth)

  const columns: ColumnsType<SponsorManagementRow> = useMemo(
    () => [
      {
        title: 'No.',
        key: 'no',
        className: CMS_TABLE_NO_COL_CLASS,
        width: TABLE_COLUMN_WIDTHS.index,
        align: 'center',
        render: (_: unknown, __: SponsorManagementRow, index: number) => tableData.length - index },
      {
        title: '구분',
        key: 'organizationKind',
        width: 100,
        align: 'center',
        render: (_: unknown, r: SponsorManagementRow) =>
          ORG_LABEL[r.organizationKind ?? 'corporate'] },
      {
        title: '후원사',
        dataIndex: 'name',
        key: 'name',
        width: 200,
        ellipsis: true },
      {
        title: '후원 상태',
        dataIndex: 'sponsorshipStatus',
        key: 'sponsorshipStatus',
        width: 116,
        align: 'center',
        onCell: () => ({
          className: SPONSOR_STATUS_CELL_CLASSNAME,
        }),
        render: (_: unknown, r: SponsorManagementRow) => (
          <SponsorSponsorshipStatusCell
            row={r}
            canWrite={canWrite}
            onStatusChange={updateSponsorshipStatus}
          />
        ) },
      {
        title: '프로그램 진행 수',
        dataIndex: 'programCount',
        key: 'programCount',
        width: 130,
        align: 'center',
        render: (value: number | undefined) =>
          value != null && Number.isFinite(value) ? formatProgramCount(value) : '-',
      },
      {
        title: '누적 후원금',
        dataIndex: 'totalDonationAmount',
        key: 'totalDonationAmount',
        width: donationColumnWidth,
        align: 'center',
        className: 'sponsor-page__donation-col',
        onHeaderCell: () => ({ className: 'sponsor-page__donation-col' }),
        onCell: () => ({ className: 'sponsor-page__donation-col' }),
        render: (value: number | undefined) =>
          value != null && Number.isFinite(value) ? formatDonationAmount(value) : '-',
      },
      {
        title: '누적 수혜자',
        dataIndex: 'totalBeneficiaryCount',
        key: 'totalBeneficiaryCount',
        width: 120,
        align: 'center',
        render: (value: number | undefined) =>
          value != null && Number.isFinite(value) ? formatBeneficiaryCount(value) : '-',
      },
      {
        title: '주 담당자',
        key: 'mainManager',
        width: TABLE_COLUMN_WIDTHS.name,
        ellipsis: true,
        render: (_: unknown, r: SponsorManagementRow) => r.managers?.[0]?.name ?? '-' },
      {
        title: '후원 시작일',
        dataIndex: 'sponsorshipStartDate',
        key: 'sponsorshipStartDate',
        width: TABLE_COLUMN_WIDTHS.date,
        render: (v: string | undefined) =>
          v ? dayjs(v).format('YYYY.MM.DD') : <Typography.Text type="secondary">-</Typography.Text> },
    ],
    [canWrite, donationColumnWidth, tableData.length, updateSponsorshipStatus]
  )

  /** 엑셀: 후원 상태는 드롭다운 셀 대신 화면 표기(「후원 중」 등)로 내보낸다 */
  const excelColumns: ColumnsType<SponsorManagementRow> = useMemo(
    () =>
      columns.map(column =>
        column.key === 'sponsorshipStatus'
          ? {
              ...column,
              render: (_: unknown, r: SponsorManagementRow) =>
                getSponsorSponsorshipStatusTag(r.sponsorshipStatus ?? 'active').label,
            }
          : column
      ),
    [columns]
  )

  return (
    <>
      <FilterTableLayout
        hasActiveFilters={hasActiveFilters}
        className="sponsor-page"
        bordered={false}
        fields={sponsorManagementFilterFields}
        filters={{
          organizationKind: pendingFilters.organizationKind,
          sponsorName: pendingFilters.sponsorName,
          managerName: pendingFilters.managerName,
          sponsorshipStatus: pendingFilters.sponsorshipStatus,
          sponsorshipStartDateRange: pendingFilters.sponsorshipStartDateRange,
        }}
        onFilterChange={handleFilterChange}
        onSearch={handleSearch}
        title="후원사 목록"
        description={`총 ${totalElements.toLocaleString()}건`}
        contentLoading={isInitialListLoading}
        actions={
          <>
            <FilterTableToolbarButton
              variant="delete"
              onClick={handleBulkDelete} >
              후원사 삭제
            </FilterTableToolbarButton>
            <FilterTableToolbarButton variant="primary" onClick={handleRegister}>
              후원사 등록
            </FilterTableToolbarButton>
          </>
        }
        excelExport={{
          accessLog: { downloadKind: 'SPONSOR_LIST_EXPORT', containedPiiTypes: ['NAME'] },
          columns: excelColumns,
          data: tableData,
          selectedRowKeys,
        }}
      >
        <CmsDataTable<SponsorManagementRow>
          rowKey="id"
          className="sponsor-page__table cms-data-table cms-data-table--hoverable"
          style={
            {
              '--sponsor-donation-col-width': `${donationColumnWidth}px`,
              '--sponsor-table-min-width': `${tableMinWidth}px`,
            } as CSSProperties
          }
          columns={columns}
          dataSource={tableData}
          loading={isListFetching && !isInitialListLoading}
          pagination={false}
          scroll={{ x: tableMinWidth }}
          onRow={record => ({
            style: { cursor: 'pointer' },
            // hover prefetch 금지: 등록 후 목록 remount 시 GET /sponsors/{id} N건 과호출.
            // 상세는 URL 반영 후 useSponsorDetailQuery가 1회 조회.
            onClick: (e: MouseEvent<HTMLElement>) => {
              const el = e.target as HTMLElement
              if (
                el.closest('.ant-table-selection-column') ||
                el.closest('.status-dropdown-cell__cell-status') ||
                el.closest('.status-dropdown-cell__status-trigger')
              ) {
                return
              }
              setSearchParams(prev => {
                const next = new URLSearchParams(prev)
                next.set('sponsorId', record.id)
                next.set('sponsorLnb', 'sponsor-detail')
                return next
              })
            },
          })}
          rowSelection={
            canWrite
              ? {
                  columnWidth: TABLE_COLUMN_WIDTHS.checkbox,
                  selectedRowKeys,
                  onChange: (keys, selectedRows) => {
                    const nextKeys = keys.map(k => String(k))
                    setSelectedRowKeys(nextKeys)
                    setSelectedRowsSnapshot(prev => {
                      const byId = new Map(prev.map(row => [String(row.id), row]))
                      for (const row of selectedRows) byId.set(String(row.id), row)
                      return nextKeys
                        .map(key => byId.get(String(key)))
                        .filter((row): row is SponsorManagementRow => row != null)
                    })
                  },
                  preserveSelectedRowKeys: true }
              : undefined
          }
        />
        <div ref={loadMoreRef} aria-hidden style={{ height: 1 }} />
      </FilterTableLayout>

      <SponsorDetailFullPageModal
        open={sponsorDetailOpen}
        onClose={closeSponsorDetail}
        sponsor={sponsorRowForDetail}
        onDeleteSponsor={handleDeleteSponsor}
      />

      <SponsorDeleteModal
        open={bulkSponsorDeleteModalOpen}
        onCancel={handleCancelBulkSponsorDelete}
        onConfirm={handleConfirmBulkSponsorDelete}
        sponsorNames={bulkSponsorDeleteNames}
        presentation="list"
        confirmLoading={bulkDeleteMutation.isPending}
      />
      <SponsorDeleteBlockedModal
        open={bulkSponsorDeleteBlockedOpen}
        onClose={handleCloseBulkSponsorDeleteBlocked}
        selectedCount={selectedSponsors.length}
      />
      <SponsorRegisterModal
        open={registerModalOpen}
        onCancel={handleRegisterModalClose}
        onSubmit={handleRegisterSubmit}
        submitting={createMutation.isPending}
      />
      <ActionResultModal
        open={actionResultModalOpen}
        title={actionResultTitle}
        body={actionResultMessage}
        onClose={handleCloseActionResultModal}
      />
    </>
  )
}
