import type { ImpactStoryNeighbor } from '../lib/adjacent'
import { impactStoryDetailPath } from '../lib/constants'
import { PFAdjacentNav } from '@/shared/ui'

type ImpactStoryAdjacentNavProps = {
  previous: ImpactStoryNeighbor | null
  next: ImpactStoryNeighbor | null
  /** 이전글·다음글로 넘어가도 처음 들어온 목록 주소를 유지한다 */
  from?: string | null
}

function toNavItem(item: ImpactStoryNeighbor | null, from?: string | null) {
  return item ? { title: item.title, to: impactStoryDetailPath(item.id, from) } : null
}

export function ImpactStoryAdjacentNav({ previous, next, from }: ImpactStoryAdjacentNavProps) {
  return <PFAdjacentNav previous={toNavItem(previous, from)} next={toNavItem(next, from)} />
}
