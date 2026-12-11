import assert from 'node:assert/strict'
import { toTalentAttachmentFields } from './talent-attachment-fields.ts'

assert.deepEqual(toTalentAttachmentFields([]), {})

assert.deepEqual(toTalentAttachmentFields([{ assetId: 101, uploadToken: 'token-a' }]), {
  attachmentAssetId: 101,
  attachmentUploadToken: 'token-a',
  attachmentAssetIds: [101],
  attachmentUploadTokens: ['token-a'],
})

assert.deepEqual(
  toTalentAttachmentFields([
    { assetId: 101, uploadToken: 'token-a' },
    { assetId: 102, uploadToken: 'token-b' },
  ]),
  {
    attachmentAssetId: 101,
    attachmentUploadToken: 'token-a',
    attachmentAssetIds: [101, 102],
    attachmentUploadTokens: ['token-a', 'token-b'],
  },
)

assert.throws(() => toTalentAttachmentFields([{ assetId: 101, uploadToken: '' }]))
assert.throws(() =>
  toTalentAttachmentFields([
    { assetId: 101, uploadToken: 'token-a' },
    { assetId: 101, uploadToken: 'token-b' },
  ]),
)

console.log('talent-attachment-fields.selfcheck: ok')