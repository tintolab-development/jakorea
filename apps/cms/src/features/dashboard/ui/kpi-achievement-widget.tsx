/**
 * 사업 별 KPI 대비 달성률 위젯
 * 프로그램별 KPI(최종 달성 인원, 파견 학교 수, 파견 학급 수) 바 차트 + 달성/KPI/달성률
 */

import { Card, Typography } from 'antd'
import { useNavigate } from 'react-router-dom'
import {
  type ProgramKpiItem,
  type KpiMetric,
} from '../api/admin-dashboard-service'
import { LoadingButton } from '@/shared/ui'
import { useDashboardSettingsStore } from '../model/dashboard-settings-store'
import { useKpiAchievementList } from '../hooks/use-kpi-achievement-list'
import { formatDashboardHeaderTotalCount } from '../api/adapters/dashboard-adapters'
import { DashboardWidgetQueryError } from './dashboard-widget-query-error'
import { DashboardWidgetEmpty } from './dashboard-widget-empty'
import { WidgetTitleWithHandle } from './widget-title-with-handle'
import { kpiEducationRecordsPath } from '../lib/dashboard-widget-links'
import '@/shared/ui/widget-more-button.css'
import './kpi-achievement-widget.css'

const { Text } = Typography
const WIDGET_KEY = 'kpi-achievement-widget'
const EMPTY_IDS: string[] = []

/** 목표 대비 달성률(%) — achieved null이면 0 (표시는 '-') */
function getRate(achieved: number | null, target: number | null): number {
  if (achieved == null || target == null || target <= 0) return 0
  return Math.min(100, Math.round((achieved / target) * 100))
}

function isAchieved(achieved: number | null, target: number | null): boolean {
  return achieved != null && target != null && target > 0 && achieved >= target
}

function formatKpiNumber(value: number | null): string {
  return value == null ? '-' : String(value)
}

function KpiBarRow({ kpi }: { kpi: KpiMetric }) {
  const disabled = kpi.applicable === false
  const rate = getRate(kpi.achieved, kpi.target)
  const achieved = isAchieved(kpi.achieved, kpi.target)
  const barPercent =
    !disabled && kpi.achieved != null && kpi.target != null && kpi.target > 0
      ? Math.min(100, (kpi.achieved / kpi.target) * 100)
      : 0

  return (
    <div
      className={
        disabled
          ? 'kpi-achievement-widget__kpi-row kpi-achievement-widget__kpi-row--disabled'
          : 'kpi-achievement-widget__kpi-row'
      }
    >
      {/* 피그마: 라벨·수치 한 줄(head) + 아래 막대 */}
      <div className="kpi-achievement-widget__kpi-head">
        <div className="kpi-achievement-widget__kpi-label">
          <span className="kpi-achievement-widget__kpi-label-main">{kpi.label}</span>
          <span className="kpi-achievement-widget__kpi-label-unit">(단위 : {kpi.description})</span>
        </div>
        <div className="kpi-achievement-widget__values">
          <span className="kpi-achievement-widget__achieved-kpi">
            {disabled
              ? '- / -'
              : `${formatKpiNumber(kpi.achieved)} / ${formatKpiNumber(kpi.target)}`}
          </span>
          <span
            className={`kpi-achievement-widget__rate-badge ${achieved ? 'kpi-achievement-widget__rate-badge--achieved' : 'kpi-achievement-widget__rate-badge--under'}`}
          >
            {disabled || kpi.achieved == null ? '-' : `${rate}%`}
          </span>
        </div>
      </div>
      <div
        className="kpi-achievement-widget__bar-bg"
        role="img"
        aria-label={`${kpi.label} ${disabled ? '해당 없음' : kpi.achieved == null ? '미제공' : `${rate}%`}`}
      >
        <div
          className={`kpi-achievement-widget__bar-fill ${achieved ? 'kpi-achievement-widget__bar-fill--achieved' : 'kpi-achievement-widget__bar-fill--under'}`}
          style={{ '--kpi-bar-percent': `${barPercent}%` } as React.CSSProperties}
        />
      </div>
    </div>
  )
}

function ProgramKpiCard({
  item,
  onOpenRecords,
}: {
  item: ProgramKpiItem
  onOpenRecords: (title: string) => void
}) {
  return (
    <button
      type="button"
      className="kpi-achievement-widget__card"
      onClick={() => onOpenRecords(item.programTitle)}
    >
      <div className="kpi-achievement-widget__card-title">{item.programTitle}</div>
      <div className="kpi-achievement-widget__kpi-list">
        {item.kpis.map(kpi => (
          <KpiBarRow key={kpi.key} kpi={kpi} />
        ))}
      </div>
    </button>
  )
}

export function KpiAchievementWidget() {
  const navigate = useNavigate()
  const allowedProgramIds =
    useDashboardSettingsStore(s => s.widgetProgramIds[WIDGET_KEY]) ?? EMPTY_IDS
  const { data, isLoading: loading, isError } = useKpiAchievementList(allowedProgramIds)
  const list = data?.items ?? []
  // 서버 전체 건수 — 받은 카드 수로 대체하지 않는다(없으면 「총 -」)
  const totalCountLabel = formatDashboardHeaderTotalCount(data?.totalCount ?? null)
  const morePath =
    list.length === 1 ? kpiEducationRecordsPath(list[0]?.programTitle) : kpiEducationRecordsPath()

  return (
    <Card
      className="kpi-achievement-widget"
      title={
        <WidgetTitleWithHandle>
          <span className="widget-card-title">사업 별 KPI 대비 달성률</span>
          <Text type="secondary" className="kpi-achievement-widget__total-count">
            {totalCountLabel}
          </Text>
          <Text type="secondary" className="kpi-achievement-widget__description">
            최종 달성 인원은 프로그램 종료 시점까지 참여한 학생 수이며, 해당 항목의 목표 인원은 프로그램
            등록 시 KPI에 설정한 참여자 최종 인원을 의미합니다.
          </Text>
        </WidgetTitleWithHandle>
      }
      extra={
        <LoadingButton
          type="link"
          size="small"
          onClick={() => navigate(morePath)}
          className="widget-more-button"
        >
          더보기
        </LoadingButton>
      }
    >
      {isError ? (
        <DashboardWidgetQueryError />
      ) : loading ? (
        <div className="kpi-achievement-widget__loading" />
      ) : list.length === 0 ? (
        <DashboardWidgetEmpty />
      ) : (
        <div className="kpi-achievement-widget__scroll">
          {list.map(item => (
            <ProgramKpiCard
              key={item.programId}
              item={item}
              onOpenRecords={title => navigate(kpiEducationRecordsPath(title))}
            />
          ))}
        </div>
      )}
    </Card>
  )
}
