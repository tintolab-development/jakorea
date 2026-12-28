import { MutationObserver, onlineManager } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { queryClient } from './query-client'

describe('queryClient mutation 기본 설정', () => {
  beforeEach(() => {
    queryClient.mount()
  })

  afterEach(() => {
    onlineManager.setOnline(true)
    queryClient.unmount()
    queryClient.clear()
  })

  it('오프라인이면 바로 실패하고, 온라인이 되어도 다시 보내지 않는다', async () => {
    onlineManager.setOnline(false)
    const mutationFn = vi.fn().mockRejectedValue(new Error('Network Error'))
    const observer = new MutationObserver(queryClient, { mutationFn })

    await expect(observer.mutate(undefined)).rejects.toThrow('Network Error')
    onlineManager.setOnline(true)
    await queryClient.resumePausedMutations()

    expect(mutationFn).toHaveBeenCalledTimes(1)
  })
})
