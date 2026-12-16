/**
 * B03 계약(JAHOMEADMINBACK main SHA 733a393)을 현재 OpenAPI 스냅샷에 반영한다.
 * 라이브 /v3/api-docs 가 아직 구버전이면 이 스크립트로 스키마만 동기화한다.
 * Outbox PublicApplicationNotificationStatusResponse enum 은 변경하지 않는다.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const specPath = join(root, 'openapi/backend.openapi.json')
const spec = JSON.parse(readFileSync(specPath, 'utf8'))

const PII_ACTIONS = ['PII_READ', 'PII_UNMASK', 'PII_UPDATE', 'PII_DELETE', 'PII_FILE_DOWNLOAD']

function stringProp(description) {
  return description ? { type: 'string', description } : { type: 'string' }
}

function nullableString(description) {
  const prop = { type: ['string', 'null'] }
  if (description) prop.description = description
  return prop
}

function int64() {
  return { type: 'integer', format: 'int64' }
}

function nullableInt64(description) {
  const prop = { type: ['integer', 'null'], format: 'int64' }
  if (description) prop.description = description
  return prop
}

function nullableInt32(description) {
  const prop = { type: ['integer', 'null'], format: 'int32' }
  if (description) prop.description = description
  return prop
}

function stringArray() {
  return { type: 'array', items: { type: 'string' } }
}

function insertQueryParams(parameters, afterName, extras) {
  const index = parameters.findIndex(item => item.name === afterName && item.in === 'query')
  const existing = new Set(parameters.filter(item => item.in === 'query').map(item => item.name))
  const toAdd = extras.filter(item => !existing.has(item.name))
  if (toAdd.length === 0) return
  if (index >= 0) parameters.splice(index + 1, 0, ...toAdd)
  else parameters.push(...toAdd)
}

function queryString(name) {
  return {
    name,
    in: 'query',
    required: false,
    schema: { type: 'string' },
  }
}

const schemas = spec.components.schemas

Object.assign(schemas.MemberLoginLogItem.properties, {
  evidenceVersion: { type: 'integer', format: 'int32' },
  recordType: stringProp('AUTHENTICATION_ATTEMPT or LEGACY_OR_OBSERVED; legacy outcome is unverified.'),
  result: stringProp('SUCCESS, FAILURE, ACCOUNT_LOCKED, MFA_FAILED or UNKNOWN.'),
  accountId: nullableInt64(),
  sourceAttemptId: nullableInt64(),
  userAgent: nullableString(),
  successYn: { type: ['boolean', 'null'] },
  failureReason: nullableString(),
})

Object.assign(schemas.AdminAccountActionLogItem.properties, {
  evidenceVersion: { type: 'integer', format: 'int32' },
  recordType: { type: 'string' },
  sourceEventId: nullableInt64(),
  actorAdminId: nullableInt64(),
  targetAdminId: nullableInt64(),
  targetName: nullableString(),
  targetLoginId: nullableString(),
  beforeRoleCode: nullableString(),
  afterRoleCode: nullableString(),
  beforeStatus: nullableString(),
  afterStatus: nullableString(),
  beforeHomepagePermissions: stringArray(),
  afterHomepagePermissions: stringArray(),
  changedFields: stringArray(),
  traceId: nullableString(),
})

Object.assign(schemas.FileDownloadLogItem.properties, {
  classificationStatus: {
    type: 'string',
    description:
      'LEGACY_UNVERIFIED, UNCLASSIFIED_CONTENT, UNCLASSIFIED_PRIVATE or SCHEMA_KNOWN. Unclassified is not "no PII".',
  },
  deliveryStage: {
    type: 'string',
    description:
      'LEGACY_UNKNOWN, PRESIGNED_URL_ISSUED or RESPONSE_PREPARED. Not browser download completion.',
  },
  exportedRowCount: nullableInt32('Output row count. Null is unknown; 0 is actually zero.'),
  subjectCount: nullableInt32(
    'Count of stored application IDs. Not a distinct-data-subject count; the ID array is not returned.',
  ),
  reviewRequired: {
    type: 'boolean',
    description: 'Privacy officer review candidate. Not notification-sent or review-completed.',
  },
})

const privacyItemAction = schemas.PrivacyAccessLogItem.properties.action
if (privacyItemAction?.enum) privacyItemAction.enum = PII_ACTIONS

const inboxItem = schemas.HomepageAdminSystemNotificationItem
if (inboxItem?.properties?.notificationType?.enum) {
  const values = new Set(inboxItem.properties.notificationType.enum)
  values.add('PRIVACY_DOWNLOAD_REVIEW')
  inboxItem.properties.notificationType.enum = [
    'CAREER_TALENT_APPLICATION',
    'CORPORATE_CONSULTATION',
    'TALENT_APPLICATION',
    'CAREER_POSTING_DEADLINE',
    'PRIVACY_DOWNLOAD_REVIEW',
  ]
}

const outbox = schemas.PublicApplicationNotificationStatusResponse?.properties?.notificationType?.enum
if (outbox?.includes('PRIVACY_DOWNLOAD_REVIEW')) {
  throw new Error('Outbox enum must not include PRIVACY_DOWNLOAD_REVIEW')
}

for (const path of [
  '/api/admin/logs/privacy-access',
  '/api/admin/logs/privacy-access/export',
]) {
  const parameters = spec.paths[path]?.get?.parameters
  if (!parameters) continue
  const action = parameters.find(item => item.name === 'action' && item.in === 'query')
  if (action?.schema?.enum) action.schema.enum = PII_ACTIONS
}

for (const path of [
  '/api/admin/logs/admin-account-actions',
  '/api/admin/logs/admin-account-actions/export',
]) {
  const parameters = spec.paths[path]?.get?.parameters
  if (!parameters) continue
  insertQueryParams(parameters, 'loginId', [queryString('targetName'), queryString('targetLoginId')])
}

writeFileSync(specPath, `${JSON.stringify(spec, null, 2)}\n`)
console.log(`Patched ${specPath} from B03 Java contract SHA 733a393`)
