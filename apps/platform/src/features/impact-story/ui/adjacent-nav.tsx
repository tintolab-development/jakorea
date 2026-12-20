import type { ImpactStoryListItem } from '../model/types'
import { impactStoryDetailPath } from '../lib/constants'
import { PFAdjacentNav } from '@/shared/ui'

type ImpactStoryAdjacentNavProps = {
  previous: ImpactStoryListItem | null
  next: ImpactStoryListItem | null
}

function toNavItem(item: ImpactStoryListItem | null) {
  return item ? { title: item.title, to: impactStoryDetailPath(item.id) } : null
}

export function ImpactStoryAdjacentNav({ previous, next }: ImpactStoryAdjacentNavProps) {
  return <PFAdjacentNav previous={toNavItem(previous)} next={toNavItem(next)} />
}
