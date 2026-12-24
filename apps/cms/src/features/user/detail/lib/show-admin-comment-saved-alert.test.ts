import { beforeEach, describe, expect, it, vi } from 'vitest'
import { resolveAdminCommentButtonLabel } from './admin-comment-copy'
import { showAdminCommentSavedAlert } from './show-admin-comment-saved-alert'

const show = vi.hoisted(() => vi.fn())
vi.mock('@/shared/ui/cms-alert-modal-api', () => ({ cmsAlertModal: { show } }))

beforeEach(() => show.mockReset())

describe('관리자 코멘트 작성·수정 구분', () => {
  it.each([undefined, null, '', '   '])('저장된 코멘트가 없으면(%j) 작성·등록 완료', previous => {
    expect(resolveAdminCommentButtonLabel(previous)).toBe('코멘트 작성')
    showAdminCommentSavedAlert(previous)
    expect(show).toHaveBeenCalledWith(expect.objectContaining({ title: '등록 완료' }))
  })

  it('저장된 코멘트가 있으면 수정·수정 완료', () => {
    expect(resolveAdminCommentButtonLabel('메모')).toBe('코멘트 수정')
    showAdminCommentSavedAlert('메모')
    expect(show).toHaveBeenCalledWith(expect.objectContaining({ title: '수정 완료' }))
  })
})
