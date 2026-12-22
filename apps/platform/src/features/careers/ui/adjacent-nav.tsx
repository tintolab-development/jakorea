import type { CareerJobListItem } from '../model/types'
import { careerPostingDetailPath } from '../lib/constants'
import { CAREERS_LIST_RETURN_STATE_KEY } from '../lib/list-params'
import { PFAdjacentNav } from '@/shared/ui'

type CareerPostingAdjacentNavProps = {
  previous: CareerJobListItem | null
  next: CareerJobListItem | null
  listReturnPath?: string
}

function toNavItem(item: CareerJobListItem | null) {
  return item ? { title: item.title, to: careerPostingDetailPath(item.id) } : null
}

export function CareerPostingAdjacentNav({
  previous,
  next,
  listReturnPath,
}: CareerPostingAdjacentNavProps) {
  return (
    <PFAdjacentNav
      previous={toNavItem(previous)}
      next={toNavItem(next)}
      linkState={
        listReturnPath ? { [CAREERS_LIST_RETURN_STATE_KEY]: listReturnPath } : undefined
      }
    />
  )
}
