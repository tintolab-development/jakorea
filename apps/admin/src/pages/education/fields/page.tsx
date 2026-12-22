/**
 * 사업분야 관리
 */

import { useCallback, useMemo, useState } from 'react'
import { Switch } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { DetailInfoForm } from '@jakorea/form-template-runtime'
import '@jakorea/form-template-runtime/detail-info-form.css'
import type { EducationBusinessField } from '@/entities/education-business-field/model/types'
import {
  useEducationBusinessFieldDocument,
  useReorderEducationBusinessFields,
  useSaveEducationBusinessFieldDocument,
  useSetEducationBusinessFieldActive,
} from '@/features/education-business-field/api/hooks'
import {
  EducationBusinessFieldDragHandle,
  EducationBusinessFieldsSortableTable,
} from '@/features/education-business-field/ui/sortable-table'
import {
  CmsButton,
  CmsInput,
  CmsTextArea,
  REQUIRED_FIELDS_INCOMPLETE_ALERT,
  showSaveCompletedAlert,
  useCmsAlert,
} from '@/shared/ui'
import { requiredColumnTitle } from '@/features/education-business-field/ui/required-column-title'
import {
  BUSINESS_FIELD_NAME_MAX_LENGTH,
  businessFieldSaveFailureAlert,
} from '@/features/education-business-field/lib/save-failure-alert'
import {
  CMS_TABLE_NO_COL_CLASS,
  CMS_TABLE_SORT_COL_CLASS,
  CMS_TABLE_USAGE_COL_CLASS,
  TABLE_COLUMN_WIDTHS,
} from '@/shared/constants/table'

import './page.css'
type DraftRow = {
  name: string
  description: string
  guideText: string
}

type DraftState = {
  mainText: string
  rows: Record<string, DraftRow>
}

function buildDraft(mainText: string, fields: EducationBusinessField[]): DraftState {
  return {
    mainText,
    rows: Object.fromEntries(
      fields.map(row => [
        row.id,
        {
          name: row.name,
          description: row.description,
          guideText: row.guideText,
        },
      ])
    ),
  }
}

const GUIDE_PLACEHOLDER = '작성된 안내사항이 없습니다'

/** Figma 35:23147 사업분야 관리_수정 — 사업분야명 220 · 설명 텍스트·안내사항 같은 폭(529:529) */
const FIELD_NAME_COLUMN_WIDTH = 220
const FIELD_TEXT_COLUMN_MIN_WIDTH = 280

function inlineFieldClass(isEditing: boolean) {
  return isEditing
    ? 'education-fields-inline-field education-fields-inline-field--edit'
    : 'education-fields-inline-field education-fields-inline-field--readonly'
}

export function EducationFieldsPage() {
  const { showAlert } = useCmsAlert()
  const docQuery = useEducationBusinessFieldDocument()
  const reorderMutation = useReorderEducationBusinessFields()
  const setActiveMutation = useSetEducationBusinessFieldActive()
  const saveMutation = useSaveEducationBusinessFieldDocument()

  const fields = useMemo(() => docQuery.data?.fields ?? [], [docQuery.data?.fields])
  const introMainText = docQuery.data?.intro.mainText ?? ''

  const [isEditing, setIsEditing] = useState(false)
  const [draft, setDraft] = useState<DraftState | null>(null)

  const displayMainText = isEditing && draft ? draft.mainText : introMainText

  const handleRowsReorder = useCallback(
    (reorderedRows: EducationBusinessField[]) => {
      void reorderMutation.mutateAsync(reorderedRows.map(row => row.id)).catch(() => {
        showAlert({
          title: '순서 변경 실패',
          content: '사업분야 순서 저장에 실패했습니다. 목록을 다시 불러옵니다.',
        })
        void docQuery.refetch()
      })
    },
    [docQuery, reorderMutation, showAlert]
  )

  const handleToggleActive = useCallback(
    (id: string, isActive: boolean) => {
      void setActiveMutation.mutateAsync({ id, isActive }).catch(() => {
        showAlert({
          title: '사용 여부 변경 실패',
          content: '사용 여부 변경에 실패했습니다. 다시 시도해 주세요.',
        })
        void docQuery.refetch()
      })
    },
    [docQuery, setActiveMutation, showAlert]
  )

  const handleStartEdit = useCallback(() => {
    setDraft(buildDraft(introMainText, fields))
    setIsEditing(true)
  }, [fields, introMainText])

  const handleCancelEdit = useCallback(() => {
    setDraft(null)
    setIsEditing(false)
  }, [])

  const handleMainTextChange = useCallback((value: string) => {
    setDraft(prev => (prev ? { ...prev, mainText: value } : prev))
  }, [])

  const handleRowFieldChange = useCallback((id: string, field: keyof DraftRow, value: string) => {
    setDraft(prev => {
      if (!prev) return prev
      const current = prev.rows[id]
      if (!current) return prev
      return {
        ...prev,
        rows: {
          ...prev.rows,
          [id]: { ...current, [field]: value },
        },
      }
    })
  }, [])

  const handleSave = useCallback(async () => {
    if (!draft) return
    const patches = fields.map(row => ({
      id: row.id,
      name: draft.rows[row.id]?.name ?? row.name,
      description: draft.rows[row.id]?.description ?? row.description,
      guideText: draft.rows[row.id]?.guideText ?? row.guideText,
    }))
    // 시안 필수(*) — 사업분야명·설명 텍스트
    if (patches.some(row => !row.name.trim() || !row.description.trim())) {
      showAlert(REQUIRED_FIELDS_INCOMPLETE_ALERT)
      return
    }
    try {
      await saveMutation.mutateAsync({
        mainText: draft.mainText,
        patches,
      })
      setDraft(null)
      setIsEditing(false)
      showSaveCompletedAlert()
    } catch (error) {
      showAlert(businessFieldSaveFailureAlert(error))
    }
  }, [draft, fields, saveMutation, showAlert])

  const columns = useMemo<ColumnsType<EducationBusinessField>>(
    () => [
      {
        title: '순서',
        key: 'sort',
        width: TABLE_COLUMN_WIDTHS.sort,
        className: CMS_TABLE_SORT_COL_CLASS,
        align: 'center',
        render: () => <EducationBusinessFieldDragHandle />,
      },
      {
        title: 'No.',
        key: 'no',
        width: TABLE_COLUMN_WIDTHS.index,
        className: CMS_TABLE_NO_COL_CLASS,
        align: 'center',
        render: (_value, _record, index) => index + 1,
      },
      {
        title: '사용 여부',
        key: 'isActive',
        width: TABLE_COLUMN_WIDTHS.usage,
        align: 'center',
        className: CMS_TABLE_USAGE_COL_CLASS,
        render: (_value, record) => (
          <Switch
            checked={record.isActive}
            onChange={checked => handleToggleActive(record.id, checked)}
            aria-label={`${record.name} 사용 여부`}
          />
        ),
      },
      {
        title: isEditing ? requiredColumnTitle('사업분야명') : '사업분야명',
        key: 'name',
        width: FIELD_NAME_COLUMN_WIDTH,
        align: 'center',
        render: (_value, record) => (
          <CmsInput
            className={inlineFieldClass(isEditing)}
            inputSize="medium"
            width="100%"
            value={draft?.rows[record.id]?.name ?? record.name}
            maxLength={BUSINESS_FIELD_NAME_MAX_LENGTH}
            readOnly={!isEditing}
            tabIndex={isEditing ? 0 : -1}
            onChange={e => {
              if (!isEditing) return
              handleRowFieldChange(record.id, 'name', e.target.value)
            }}
            aria-label={`사업분야명 ${record.sortOrder}`}
          />
        ),
      },
      {
        title: isEditing ? requiredColumnTitle('설명 텍스트') : '설명 텍스트',
        key: 'description',
        // 유연 열 — 안내사항과 남는 폭을 같이 나눈다
        minWidth: FIELD_TEXT_COLUMN_MIN_WIDTH,
        align: 'center',
        render: (_value, record) => {
          const value = draft?.rows[record.id]?.description ?? record.description
          return (
            <CmsTextArea
              className={inlineFieldClass(isEditing)}
              inputSize="medium"
              width="100%"
              layout="fixed"
              // 조회·수정 모두 내용 줄 수만큼(hug) — 조회는 rows=1 단일행 규격(행간 40px)을 타지 않아 줄바꿈과 무관하게 행간 동일
              autoSize={{ minRows: 1 }}
              value={value}
              readOnly={!isEditing}
              tabIndex={isEditing ? 0 : -1}
              onChange={e => {
                if (!isEditing) return
                handleRowFieldChange(record.id, 'description', e.target.value)
              }}
              aria-label={`설명 텍스트 ${record.sortOrder}`}
            />
          )
        },
      },
      {
        title: '안내사항',
        key: 'guideText',
        // 유연 열 — 설명 텍스트와 남는 폭을 같이 나눈다
        minWidth: FIELD_TEXT_COLUMN_MIN_WIDTH,
        align: 'center',
        render: (_value, record) => {
          const value = draft?.rows[record.id]?.guideText ?? record.guideText
          return (
            <CmsTextArea
              className={inlineFieldClass(isEditing)}
              inputSize="medium"
              width="100%"
              layout="fixed"
              // 조회·수정 모두 내용 줄 수만큼(hug) — 조회는 rows=1 단일행 규격(행간 40px)을 타지 않아 줄바꿈과 무관하게 행간 동일
              autoSize={{ minRows: 1 }}
              value={value}
              placeholder={GUIDE_PLACEHOLDER}
              readOnly={!isEditing}
              tabIndex={isEditing ? 0 : -1}
              onChange={e => {
                if (!isEditing) return
                handleRowFieldChange(record.id, 'guideText', e.target.value)
              }}
              aria-label={`안내사항 ${record.sortOrder}`}
            />
          )
        },
      },
    ],
    [draft, handleRowFieldChange, handleToggleActive, isEditing]
  )

  return (
    <div className="education-fields-page">
      <div className="admin-list-card education-fields-card">
        <div className="admin-list-toolbar">
          <div className="table-header-title--wrapper">
            <span className="table-title">사업분야 관리</span>
          </div>
          <div className="table-header-actions--wrapper">
            {isEditing ? (
              <>
                <CmsButton
                  variant="secondary"
                  size="h40"
                  type="button"
                  onClick={handleCancelEdit}
                  disabled={saveMutation.isPending} >
                  취소
                </CmsButton>
                <CmsButton
                  variant="primary"
                  size="h40"
                  type="button"
                  loading={saveMutation.isPending}
                  onClick={() => {
                    void handleSave()
                  }} >
                  저장
                </CmsButton>
              </>
            ) : (
              <CmsButton
                variant="primary"
                size="h40"
                type="button"
                onClick={handleStartEdit}
                disabled={docQuery.isLoading || fields.length === 0} >
                수정
              </CmsButton>
            )}
          </div>
        </div>

        <div className="education-fields-page__body">
          <section className="education-fields-page__section" aria-labelledby="edu-fields-intro">
            <h2 id="edu-fields-intro" className="education-fields-page__section-title">
              소개글
            </h2>
            <DetailInfoForm
              title="소개글"
              hideHeader
              mode="edit"
              className="education-fields-page__intro-form"
            >
              <DetailInfoForm.Row type="single">
                <DetailInfoForm.Field
                  label="메인 텍스트"
                  labelWidth={200}
                  view={null}
                  edit={
                    <CmsInput
                      className={inlineFieldClass(isEditing)}
                      inputSize="medium"
                      width="100%"
                      value={displayMainText}
                      readOnly={!isEditing}
                      tabIndex={isEditing ? 0 : -1}
                      onChange={e => {
                        if (!isEditing) return
                        handleMainTextChange(e.target.value)
                      }}
                      aria-label="메인 텍스트"
                    />
                  }
                />
              </DetailInfoForm.Row>
            </DetailInfoForm>
          </section>

          <section className="education-fields-page__section" aria-labelledby="edu-fields-list">
            <h2 id="edu-fields-list" className="education-fields-page__section-title">
              사업분야
            </h2>
            <EducationBusinessFieldsSortableTable
              rows={fields}
              columns={columns}
              loading={docQuery.isLoading}
              onRowsReorder={handleRowsReorder}
            />
          </section>
        </div>
      </div>
    </div>
  )
}
