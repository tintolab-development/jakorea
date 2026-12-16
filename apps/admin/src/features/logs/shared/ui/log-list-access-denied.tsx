import { AdminEmptyNoDataIcon, AdminEmptyState } from '@jakorea/admin-ui/empty'
import type { LogListAuthDenial } from '@/features/logs/shared/lib/log-list-auth'

/** 로그 목록 GET — 401 또는 MASTER + HOMEPAGE_VIEW 외 403. 이전 행·엑셀 버튼은 렌더하지 않는다. */
export function LogListAccessDenied({ reason = 'forbidden' }: { reason?: LogListAuthDenial }) {
  const title = reason === 'unauthorized' ? '인증이 필요합니다' : '조회 권한 없음'
  const description =
    reason === 'unauthorized'
      ? '로그인 상태가 만료되었거나 인증되지 않았습니다. 다시 로그인한 뒤 조회해 주세요.'
      : '로그 목록은 최고관리자(MASTER)와 홈페이지 조회 권한이 모두 필요합니다.'
  return (
    <div className="log-list-page">
      <AdminEmptyState title={title} description={description} icon={<AdminEmptyNoDataIcon />} />
    </div>
  )
}

/** 첫 조회가 401/403이 아닌 오류로 실패했을 때. 빈 목록으로 보이지 않게 한다. */
export function LogListLoadFailed() {
  return (
    <div className="log-list-page">
      <AdminEmptyState
        title="목록을 불러오지 못했습니다"
        description="서버 응답을 확인하지 못했습니다. 잠시 후 다시 조회해 주세요."
        icon={<AdminEmptyNoDataIcon />}
      />
    </div>
  )
}
