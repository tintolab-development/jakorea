/** Optional thumbnails may be absent, but an explicit selection must have a confirmed file ID. */
export function assertRecruitmentThumbnailReady(fileName: unknown, fileObjectId: unknown): void {
  const selected = typeof fileName === 'string' && fileName.trim().length > 0
  const confirmed = typeof fileObjectId === 'number' && Number.isSafeInteger(fileObjectId) && fileObjectId > 0
  if ((selected || fileObjectId != null) && !confirmed) {
    throw new Error('썸네일 업로드가 완료되지 않았습니다. 실패한 파일을 삭제하거나 다시 업로드해 주세요.')
  }
}
