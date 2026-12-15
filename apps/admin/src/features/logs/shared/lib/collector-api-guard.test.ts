/** @vitest-environment node */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const adminSrc = join(dirname(fileURLToPath(import.meta.url)), '../../../..')

const UI_FILES = [
  'features/member-login-log/api/service.ts',
  'features/admin-account-log/api/service.ts',
  'features/pii-access-log/api/service.ts',
  'features/file-download-log/api/service.ts',
  'features/bug-issue-log/api/service.ts',
  'pages/logs/member-login/page.tsx',
  'pages/logs/admin-account/page.tsx',
  'pages/logs/pii-access/page.tsx',
  'pages/logs/file-download/page.tsx',
  'pages/logs/bugs/page.tsx',
]

const FORBIDDEN = [
  'createMemberLogin(',
  'createAdminAccountAction(',
  '/api/admin/logs/login-attempts',
  '/api/admin/logs/admin-account-actions/v2',
  "method: 'POST'",
]

const OUTBOX_ENUM = join(
  adminSrc,
  'shared/api/generated/logs/schemas/publicApplicationNotificationStatusResponseNotificationType.ts',
)

describe('로그 화면은 Collector POST 를 호출하지 않는다', () => {
  it.each(UI_FILES)('%s', relative => {
    const source = readFileSync(join(adminSrc, relative), 'utf8')
    for (const token of FORBIDDEN) {
      expect(source).not.toContain(token)
    }
    expect(source).not.toMatch(/axiosInstance\.post\(/)
  })
})

describe('아웃박스 enum 은 인앱 전용 알림을 포함하지 않는다', () => {
  it('PRIVACY_DOWNLOAD_REVIEW 를 메일 아웃박스 타입에 넣지 않는다', () => {
    const source = readFileSync(OUTBOX_ENUM, 'utf8')
    expect(source).not.toContain('PRIVACY_DOWNLOAD_REVIEW')
  })
})
