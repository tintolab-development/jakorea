import { CmsButton } from '@/shared/ui/cms-button'
import { useUserDetailFullpageShell } from './user-detail-fullpage-shell-context'

/** 기본 정보 수정 중 헤더 — [취소]·[저장] (회원 상세·강사 신청 상세 공통) */
export function BasicInfoEditControls() {
  const pageShell = useUserDetailFullpageShell()
  return (
    <>
      <CmsButton
        size="large"
        variant="secondary"
        disabled={pageShell.basicInfoSaveLoading}
        onClick={pageShell.onCancelBasicInfoEdit}
      >
        취소
      </CmsButton>
      <CmsButton
        size="large"
        variant="primary"
        loading={pageShell.basicInfoSaveLoading}
        onClick={() => {
          void pageShell.onSaveBasicInfoEdit()
        }}
      >
        저장
      </CmsButton>
    </>
  )
}
