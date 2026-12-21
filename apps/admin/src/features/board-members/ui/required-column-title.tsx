/**
 * 이사회 관리 표 — 수정 모드 열 제목 필수 표시 (`한글 성명 *`)
 * 별표는 글자 흐름 밖(절대 배치)이라 헤더 글자 위치가 움직이지 않는다 (푸터·기업후원 안내 표와 동일 패턴)
 */
export function requiredColumnTitle(label: string) {
  return (
    <span className="board-members-table__th-label">
      {label}
      <span className="board-members-table__required" aria-hidden>
        *
      </span>
    </span>
  )
}
