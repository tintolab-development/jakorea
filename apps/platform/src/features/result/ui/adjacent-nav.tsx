import type { ResultListItem } from '../model/types'
import { resultDetailPath } from '../lib/constants'
import { PFAdjacentNav } from '@/shared/ui'

type ResultAdjacentNavProps = {
  previous: ResultListItem | null
  next: ResultListItem | null
}

function toNavItem(item: ResultListItem | null) {
  return item ? { title: item.title, to: resultDetailPath(item.id) } : null
}

export function ResultAdjacentNav({ previous, next }: ResultAdjacentNavProps) {
  return <PFAdjacentNav previous={toNavItem(previous)} next={toNavItem(next)} />
}
