/**
 * BE P0 member-permission-management 필드를 backend.openapi.json에 반영.
 * BE /v3/api-docs 미동기화 시 FE Orval codegen용 — BE spec handoff 2026-08-28 기준.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const inputPath = join(__dirname, '../openapi/backend.openapi.json')

const spec = JSON.parse(readFileSync(inputPath, 'utf8'))
const schemas = spec.components?.schemas ?? {}

function ensureProperty(schemaName, propName, propSchema) {
  const schema = schemas[schemaName]
  if (!schema?.properties) {
    console.warn(`skip ${schemaName}: schema not found`)
    return false
  }
  if (schema.properties[propName]) {
    return false
  }
  schema.properties[propName] = propSchema
  return true
}

let patched = 0

if (
  ensureProperty('InstructorRoleRequestDetailResponse', 'joinedAt', {
    type: 'string',
    format: 'date-time',
    description: '회원 가입일 (member.joined_at)',
  })
) {
  patched++
}

if (
  ensureProperty('InstructorRoleRequestDetailResponse', 'notificationResentAt', {
    type: 'string',
    format: 'date-time',
    nullable: true,
    description: '승인 알림 재발송 시각',
  })
) {
  patched++
}

if (
  ensureProperty('InstructorRoleRequestDetailResponse', 'socialAccounts', {
    type: 'array',
    description: 'CONNECTED 소셜 계정 (GOOGLE/KAKAO/NAVER)',
    items: { $ref: '#/components/schemas/AdminLinkedSocialAccountResponse' },
  })
) {
  patched++
}

if (
  ensureProperty('TermsAgreement', 'agreedAt', {
    type: 'string',
    format: 'date-time',
    description: '약관 동의 시각',
  })
) {
  patched++
}

if (
  ensureProperty('AdminAccountApprovalDetailResponse', 'notificationResentAt', {
    type: 'string',
    format: 'date-time',
    nullable: true,
    description: '승인 알림 재발송 시각',
  })
) {
  patched++
}

// BE 회신 2026-12-29 — 관리자 신청 상세의 승인 알림 구분 값 (BE 브랜치 병합 전 선반영)
const adminApprovalNotificationProps = {
  approvalNotificationCase: {
    type: 'string',
    enum: ['CASE_1', 'CASE_2', 'NONE'],
    description:
      '승인 알림 CASE. CASE_1=아직 유효화·발송되지 않음, CASE_2=이미 유효화되었거나 외부 발송 단계 진입, NONE=승인 알림 이력 없음. GET 스냅샷이며 취소 API가 처리 시점에 다시 평가한다.',
  },
  approvalNotificationState: {
    type: 'string',
    enum: ['NONE', 'SCHEDULED', 'PENDING', 'PROCESSING', 'SENT', 'UNKNOWN'],
    description: '승인 알림 상태. 여러 이벤트가 있으면 가장 진행된 상태를 반환한다.',
  },
  approvalNotificationScheduledAt: {
    type: 'string',
    format: 'date-time',
    nullable: true,
    description: '아직 도래하지 않은 승인 알림 예약 시각 중 가장 늦은 값',
  },
  approvalNotificationSentAt: {
    type: 'string',
    format: 'date-time',
    nullable: true,
    description: '승인 알림 외부 발송 시각 중 가장 늦은 값. 없으면 null',
  },
}
for (const [propName, propSchema] of Object.entries(adminApprovalNotificationProps)) {
  if (ensureProperty('AdminAccountApprovalDetailResponse', propName, propSchema)) {
    patched++
  }
}

const listOp = spec.paths?.['/api/admin/admin-approval-requests']?.get
if (listOp?.parameters && !listOp.parameters.some(p => p.name === 'status')) {
  listOp.parameters.splice(2, 0, {
    name: 'status',
    in: 'query',
    description:
      '승인 상태 필터. FE UI enum PENDING|APPROVED|REJECTED — BE가 PENDING_VERIFICATION/ACTIVE/REJECTED_VERIFICATION으로 normalize',
    required: false,
    schema: { type: 'string' },
  })
  patched++
}

writeFileSync(inputPath, `${JSON.stringify(spec, null, 2)}\n`)
console.log(`Patched backend.openapi.json (${patched} changes)`)
