import type { NoticeNeighbor } from '../lib/adjacent'
import { noticeDetailPath } from '../lib/constants'
import { NOTICES_LIST_RETURN_STATE_KEY } from '../lib/list-params'
import { PFAdjacentNav } from '@/shared/ui'

type NoticeAdjacentNavProps = {
  previous: NoticeNeighbor | null
  next: NoticeNeighbor | null
  listReturnPath?: string
}

function toNavItem(item: NoticeNeighbor | null) {
  return item ? { title: item.title, to: noticeDetailPath(item.id) } : null
}

export function NoticeAdjacentNav({ previous, next, listReturnPath }: NoticeAdjacentNavProps) {
  return (
    <PFAdjacentNav
      previous={toNavItem(previous)}
      next={toNavItem(next)}
      linkState={
        listReturnPath ? { [NOTICES_LIST_RETURN_STATE_KEY]: listReturnPath } : undefined
      }
    />
  )
}
