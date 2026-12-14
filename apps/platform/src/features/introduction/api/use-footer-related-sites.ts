import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useRef, useState } from 'react'
import { isHomepageApiConfigured } from '@/shared/lib/api-remote-env'
import {
  footerRelatedSitesPlaceholder,
  mapWorldwideLinksToFooterRelatedSites,
  type FooterRelatedSiteItem,
} from '../lib/footer-related-sites.ts'
import { publicOrganizationQueryOptions } from './hooks.ts'

export type FooterRelatedSitesLoadState = 'idle' | 'loading' | 'ready' | 'error'

export function useFooterRelatedSites() {
  const remote = isHomepageApiConfigured()
  const queryClient = useQueryClient()
  const [items, setItems] = useState<FooterRelatedSiteItem[]>(() => footerRelatedSitesPlaceholder())
  const [loadState, setLoadState] = useState<FooterRelatedSitesLoadState>('idle')
  const inflightRef = useRef<Promise<void> | null>(null)

  const ensureLoaded = useCallback(async () => {
    if (!remote) {
      setItems(footerRelatedSitesPlaceholder())
      setLoadState('error')
      return
    }
    if (inflightRef.current) {
      await inflightRef.current
      return
    }

    const run = async () => {
      setLoadState(prev => (prev === 'ready' ? prev : 'loading'))
      try {
        const options = publicOrganizationQueryOptions()
        const data = await queryClient.fetchQuery(options)
        setItems(mapWorldwideLinksToFooterRelatedSites(data.worldwide?.links))
        setLoadState('ready')
      } catch {
        setItems(footerRelatedSitesPlaceholder())
        setLoadState('error')
      }
    }

    inflightRef.current = run().finally(() => {
      inflightRef.current = null
    })
    await inflightRef.current
  }, [queryClient, remote])

  return { items, loadState, ensureLoaded }
}