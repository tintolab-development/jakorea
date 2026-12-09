import { CmsTableEmptyState } from '@/shared/ui/cms-table-empty-state'

/** 캘린더 뷰 오른쪽 목록 0건 — CMS 표 공통 빈 상태(아이콘·문구)를 그대로 쓴다 */
export function CalendarListEmptyState() {
  return <CmsTableEmptyState variant="no-data" />
}
