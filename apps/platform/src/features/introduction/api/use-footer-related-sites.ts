import { useQuery } from '@tanstack/react-query'
import { isHomepageApiConfigured } from '@/shared/lib/api-remote-env'
import {
  footerRelatedSitesPlaceholder,
  mapWorldwideLinksToFooterRelatedSites,
} from '../lib/footer-related-sites.ts'
import { publicOrganizationQueryOptions } from './hooks.ts'

/** 관련 사이트 열기 시에만 조회하며 기관소개와 동일한 캐시 정책을 사용한다. */
export function useFooterRelatedSites(isOpen: boolean) {
  const remote = isHomepageApiConfigured()
  const query = useQuery({
    ...publicOrganizationQueryOptions(),
    enabled: remote && isOpen,
  })

  // 갱신 중이거나 오류가 나면 이전 URL을 클릭할 수 없도록 한다.
  const items = remote && query.isSuccess && !query.isFetching
    ? mapWorldwideLinksToFooterRelatedSites(query.data.worldwide?.links)
    : footerRelatedSitesPlaceholder()

  return { items }
}
