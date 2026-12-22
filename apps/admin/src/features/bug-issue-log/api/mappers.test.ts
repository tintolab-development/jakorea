/** @vitest-environment node */
import { describe, expect, it } from 'vitest'
import { formatBugIssueSource } from '@/entities/bug-issue-log/lib/format-source'
import {
  mapSystemIssuesPageToDomain,
  toSystemIssuesExportParams,
  toSystemIssuesParams,
} from './mappers'

describe('bug-issue-log mappers', () => {
  it('SERVER와 CLIENT를 구분하고 원문을 추정하지 않는다', () => {
    const mapped = mapSystemIssuesPageToDomain({
      items: [
        {
          id: 1,
          errorMessage: 'UNCLASSIFIED_SERVER_ERROR [MASKED]',
          userName: 'admin',
          occurredAt: '2026-12-01T00:00:00+09:00',
          source: 'SERVER',
          screenPath: null,
        },
        {
          id: 2,
          errorMessage: 'TypeError [MASKED]',
          userName: 'admin',
          occurredAt: '2026-12-01T01:00:00+09:00',
          source: 'CLIENT',
          screenPath: '/logs/file-download',
        },
      ],
      totalCount: 2,
    })
    expect(formatBugIssueSource(mapped.rows[0]?.source)).toBe('서버')
    expect(formatBugIssueSource(mapped.rows[1]?.source)).toBe('클라이언트')
    expect(mapped.rows[1]?.screenPath).toBe('/logs/file-download')
    expect(mapped.rows[0]?.errorMessage).toBe('UNCLASSIFIED_SERVER_ERROR [MASKED]')
  })

  it('엑셀 파라미터에 source 필터를 넣지 않는다', () => {
    const filter = { userName: 'admin', from: '2026-12-01', to: '2026-12-16' }
    expect(toSystemIssuesParams(filter)).toMatchObject({ userName: 'admin' })
    expect(toSystemIssuesExportParams(filter)).toEqual({
      userName: 'admin',
      from: '2026-12-01',
      to: '2026-12-16',
    })
    expect(toSystemIssuesExportParams(filter)).not.toHaveProperty('source')
  })
})
