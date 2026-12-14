import { QueryClient } from '@tanstack/react-query'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { publicOrganizationQueryOptions } from '../src/features/introduction/api/hooks'
import { mapWorldwideLinksToFooterRelatedSites } from '../src/features/introduction/lib/footer-related-sites'

const fetchPublicOrganization = vi.fn()

vi.mock('../src/features/introduction/api/client', () => ({
  fetchPublicOrganization: (...args: unknown[]) => fetchPublicOrganization(...args),
}))

describe('Footer related sites — publicOrganizationQueryOptions 재사용', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    fetchPublicOrganization.mockResolvedValue({
      worldwide: {
        links: [{ linkCode: 'JA_WORLDWIDE', externalUrl: 'https://from-api.example/' }],
      },
    })
  })

  it('fetchQuery 응답으로 푸터 href를 만든다 (Footer와 동일 경로)', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const data = await queryClient.fetchQuery(publicOrganizationQueryOptions())
    const items = mapWorldwideLinksToFooterRelatedSites(data.worldwide?.links)
    expect(items[0]?.href).toBe('https://from-api.example/')
    expect(fetchPublicOrganization).toHaveBeenCalledTimes(1)
  })

  it('동시 fetchQuery는 QueryClient가 중복 요청을 합친다', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const opts = publicOrganizationQueryOptions()
    let resolve!: (value: unknown) => void
    fetchPublicOrganization.mockImplementation(
      () =>
        new Promise(r => {
          resolve = r
        }),
    )
    const p1 = queryClient.fetchQuery(opts)
    const p2 = queryClient.fetchQuery(opts)
    resolve({
      worldwide: { links: [{ linkCode: 'JA_WORLDWIDE', externalUrl: 'https://once.example/' }] },
    })
    const [d1, d2] = await Promise.all([p1, p2])
    const items = mapWorldwideLinksToFooterRelatedSites(d1.worldwide?.links)
    expect(items[0]?.href).toBe('https://once.example/')
    expect(d2).toBe(d1)
    expect(fetchPublicOrganization).toHaveBeenCalledTimes(1)
  })
})