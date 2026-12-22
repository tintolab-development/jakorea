import { beforeEach, describe, expect, it, vi } from 'vitest'
const post = vi.hoisted(() => vi.fn())
vi.mock('@/shared/api/axios-instance', () => ({ axiosClient: { post } }))
import { postMetricEvent, postVisitorSession } from '../src/features/analytics/api/client'
beforeEach(() => post.mockReset().mockResolvedValue({ data: { counted: false, ttlSeconds: 90, confirmationRequired: false } }))
describe('H08 actual public analytics HTTP client', () => {
  it('preserves cookie credentials, public auth isolation and nested envelope', async () => {
    const expected = { counted: false, ttlSeconds: 90, confirmationRequired: false }
    post.mockResolvedValueOnce({ data: { success: true, data: expected } })
    expect(await postVisitorSession()).toEqual(expected)
    expect(post).toHaveBeenCalledWith('/api/public/analytics/sessions',undefined,
      expect.objectContaining({ withCredentials: true, skipAuth: true, skipRefresh: true, timeout: 8000 }))
  })
  it('sends exactly the legacy/page metric body or canonical post body', async () => {
    await postMetricEvent('JA_ORGANIZATION_VIEW')
    await postMetricEvent('JA_RECRUIT_POST_VIEW','42')
    expect(post.mock.calls.map(call => call.slice(0,2))).toEqual([
      ['/api/public/analytics/events',{ metricCode:'JA_ORGANIZATION_VIEW' }],
      ['/api/public/analytics/events',{ metricCode:'JA_RECRUIT_POST_VIEW',targetId:'42' }],
    ])
    for (const call of post.mock.calls) expect(call[2]).toMatchObject({ withCredentials:true, skipAuth:true, skipRefresh:true })
  })
})
