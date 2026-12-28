/**
 * 앱 전역 QueryClient 싱글톤
 * Provider·auth 경계(clear/remove)에서 동일 인스턴스 사용
 */
import { QueryClient } from '@tanstack/react-query'
import { queryRetryDelay, shouldRetryQuery } from '@/shared/lib/query-retry'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 10 * 60_000,
      refetchOnWindowFocus: false,
      refetchOnReconnect: true,
      retry: shouldRetryQuery,
      retryDelay: queryRetryDelay,
    },
    mutations: {
      // 기본값(`online`)은 오프라인에서 요청을 멈춰 두었다가 온라인이 되면 자동으로 보낸다.
      // 저장·승인·발송은 바로 실패시키고, 다시 보낼지는 사용자가 정한다.
      networkMode: 'always',
      retry: false,
    },
  },
})
