import type {
  TalentAttachmentRequestFields,
  UploadedTalentAttachment,
} from '../api/types'

function assertValidTalentAttachmentPairs(attachments: readonly UploadedTalentAttachment[]): void {
  const ids = attachments.map(item => item.assetId)
  if (ids.some(id => !Number.isInteger(id) || id <= 0)) {
    throw new Error('첨부 정보가 올바르지 않습니다.')
  }
  if (attachments.some(item => !item.uploadToken.trim())) {
    throw new Error('첨부 정보가 올바르지 않습니다.')
  }
  if (new Set(ids).size !== ids.length) {
    throw new Error('첨부 정보가 올바르지 않습니다.')
  }
  if (attachments.length > 10) {
    throw new Error('첨부 파일은 최대 10개까지 등록할 수 있습니다.')
  }
}

/** prepare→confirm 이후 쌍 배열에서 최종 신청 첨부 필드를 만든다. */
export function toTalentAttachmentFields(
  attachments: readonly UploadedTalentAttachment[],
): TalentAttachmentRequestFields {
  if (attachments.length === 0) return {}
  assertValidTalentAttachmentPairs(attachments)
  const ids = attachments.map(item => item.assetId)
  const tokens = attachments.map(item => item.uploadToken)
  return {
    attachmentAssetId: ids[0],
    attachmentUploadToken: tokens[0],
    attachmentAssetIds: ids,
    attachmentUploadTokens: tokens,
  }
}