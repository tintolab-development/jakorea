/**
 * 푸터 — 유관기관 로고 배너
 */

import { useCallback, useMemo, useRef, useState } from 'react'
import { Switch } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import type { FooterRelatedLogo } from '@/entities/footer/model/types'
import {
  useFooterRelatedLogosList,
  useReorderFooterRelatedLogos,
  useSaveFooterRelatedLogo,
  useSetFooterRelatedLogoActive,
} from '@/features/footer/api/hooks'
import {
  RelatedLogoFormModal,
  type RelatedLogoFormValues,
} from '@/features/footer/ui/related-logo-form-modal'
import { footerRelatedLogoSaveFailureAlert } from '@/features/footer/lib/mutation-failure-alert'
import { FooterDragHandle, FooterSortableTable } from '@/features/footer/ui/sortable-table'
import {
  CMS_TABLE_NO_COL_CLASS,
  CMS_TABLE_SORT_COL_CLASS,
  CMS_TABLE_USAGE_COL_CLASS,
  TABLE_COLUMN_WIDTHS,
} from '@/shared/constants/table'
import { CmsButton, showSaveCompletedAlert, useCmsAlert } from '@/shared/ui'

import './section-shared.css'

/** 수정 버튼 88 + 좌우 패딩 (TABLE_COLUMN_WIDTHS.action=72 로는 부족) */
const RELATED_LOGO_ACTION_COL_WIDTH = 140

const EMPTY_NAME = '등록된 기관 로고가 없습니다'
const EMPTY_LINK = '연결된 링크가 없습니다'

export function FooterRelatedLogosSection() {
  const { showAlert } = useCmsAlert()
  const listQuery = useFooterRelatedLogosList()
  const reorderMutation = useReorderFooterRelatedLogos()
  const setActiveMutation = useSetFooterRelatedLogoActive()
  const saveMutation = useSaveFooterRelatedLogo()

  const rows = useMemo(() => listQuery.data ?? [], [listQuery.data])
  const [editing, setEditing] = useState<FooterRelatedLogo | null>(null)
  const inFlightRef = useRef(false)

  const handleRowsReorder = useCallback(
    (reordered: FooterRelatedLogo[]) => {
      void reorderMutation.mutateAsync(reordered.map(r => r.id)).catch(() => {
        showAlert({
          title: '순서 변경 실패',
          content: '로고 배너 순서 저장에 실패했습니다. 목록을 다시 불러옵니다.',
        })
        void listQuery.refetch()
      })
    },
    [listQuery, reorderMutation, showAlert]
  )

  const handleToggleActive = useCallback(
    (id: string, isActive: boolean) => {
      void setActiveMutation.mutateAsync({ id, isActive }).catch(() => {
        showAlert({
          title: '사용 여부 변경 실패',
          content: '사용 여부 변경에 실패했습니다. 다시 시도해 주세요.',
        })
        void listQuery.refetch()
      })
    },
    [listQuery, setActiveMutation, showAlert]
  )

  const handleSubmit = useCallback(
    async (values: RelatedLogoFormValues) => {
      if (!editing || inFlightRef.current || saveMutation.isPending) return
      inFlightRef.current = true
      try {
        await saveMutation.mutateAsync({
          id: editing.id,
          partnerId: editing.partnerId,
          version: editing.version,
          isActive: values.isActive,
          name: values.name,
          linkUrl: values.linkUrl,
          logoUrl: values.logoUrl,
          logoFileName: values.logoFileName,
          logoAssetId: values.logoAssetId,
          logoFile: values.logoFile,
        })
        setEditing(null)
        showSaveCompletedAlert()
      } catch (error) {
        showAlert(footerRelatedLogoSaveFailureAlert(error))
        await listQuery.refetch()
      } finally {
        inFlightRef.current = false
      }
    },
    [editing, listQuery, saveMutation, showAlert]
  )

  const columns = useMemo<ColumnsType<FooterRelatedLogo>>(
    () => [
      {
        title: '순서',
        key: 'sort',
        width: TABLE_COLUMN_WIDTHS.sort,
        className: CMS_TABLE_SORT_COL_CLASS,
        align: 'center',
        render: () => <FooterDragHandle />,
      },
      {
        title: 'No.',
        key: 'no',
        width: TABLE_COLUMN_WIDTHS.index,
        className: CMS_TABLE_NO_COL_CLASS,
        align: 'center',
        render: (_v, _r, index) => index + 1,
      },
      {
        title: '사용 여부',
        key: 'isActive',
        width: TABLE_COLUMN_WIDTHS.usage,
        align: 'center',
        className: CMS_TABLE_USAGE_COL_CLASS,
        render: (_v, record) => (
          <Switch
            checked={record.isActive}
            onChange={checked => handleToggleActive(record.id, checked)}
            aria-label={`${record.name || '유관기관'} 사용 여부`}
          />
        ),
      },
      {
        title: '로고',
        key: 'logo',
        width: 220,
        align: 'center',
        render: (_v, record) =>
          record.hasContent && record.logoUrl ? (
            <div className="footer-section__thumb">
              <img src={record.logoUrl} alt="" />
            </div>
          ) : (
            <div className="footer-section__thumb footer-section__thumb--empty" aria-hidden>
              —
            </div>
          ),
      },
      {
        title: '기관명',
        key: 'name',
        align: 'center',
        ellipsis: true,
        render: (_v, record) =>
          record.hasContent && record.name ? (
            <span>{record.name}</span>
          ) : (
            <span className="footer-section__empty-name">{EMPTY_NAME}</span>
          ),
      },
      {
        title: '연결 링크',
        key: 'linkUrl',
        minWidth: 280,
        align: 'center',
        ellipsis: true,
        render: (_v, record) => {
          const url = record.linkUrl?.trim() ?? ''
          if (!url) {
            return <span className="footer-section__empty-name">{EMPTY_LINK}</span>
          }
          return <span title={url}>{url}</span>
        },
      },
      {
        title: '관리',
        key: 'action',
        /* Figma 2100:89719 — 관리 열 140 (수정 버튼 h32 100 + 좌우 12) */
        width: RELATED_LOGO_ACTION_COL_WIDTH,
        align: 'center',
        render: (_v, record) => (
          <CmsButton
            variant="secondary"
            size="h32"
            type="button"
            onClick={() => setEditing(record)}
          >
            수정
          </CmsButton>
        ),
      },
    ],
    [handleToggleActive]
  )

  return (
    <>
      <section className="admin-list-card footer-section footer-related-logos-section">
        <div className="admin-list-toolbar">
          <div className="table-header-title--wrapper">
            <span className="table-title">■ 유관기관 로고 배너</span>
            <span className="table-description">기관명은 홈페이지에서 별도 노출되지 않습니다.</span>
          </div>
        </div>
        <div className="footer-section__table-scroll">
          <FooterSortableTable
            className="footer-related-logos-table"
            rows={rows}
            columns={columns}
            loading={listQuery.isLoading}
            onRowsReorder={handleRowsReorder}
          />
        </div>
      </section>

      <RelatedLogoFormModal
        open={Boolean(editing)}
        initial={editing}
        confirmLoading={saveMutation.isPending}
        onCancel={() => {
          if (!inFlightRef.current) setEditing(null)
        }}
        onSubmit={values => {
          void handleSubmit(values)
        }}
      />
    </>
  )
}
