/** Platform `apps/platform/src/shared/ui/pf-textarea/clip-text-to-max-length.ts` 와 같은 규칙 — 한쪽을 바꾸면 함께 바꾼다. */
export type ClippedText = {
  value: string
  /** 자른 뒤 커서가 있어야 할 위치 */
  caret: number
}

function isHighSurrogate(code: number): boolean {
  return code >= 0xd800 && code <= 0xdbff
}

function isLowSurrogate(code: number): boolean {
  return code >= 0xdc00 && code <= 0xdfff
}

/** 이모지처럼 두 칸을 쓰는 글자의 가운데라면 한 칸 앞으로 옮긴다 */
function avoidSplittingPair(value: string, index: number): number {
  if (index <= 0 || index >= value.length) return index
  return isHighSurrogate(value.charCodeAt(index - 1)) && isLowSurrogate(value.charCodeAt(index))
    ? index - 1
    : index
}

/**
 * 글자 수 상한을 넘은 입력값을 상한에 맞춘다.
 *
 * 브라우저 기본 `maxLength` 는 한글처럼 조합해서 넣는 글자를 조합 중에는 막지 않고,
 * 조합이 끝난 뒤 잘라 주는지도 운영체제·입력기마다 다르다. 그래서 입력 컴포넌트가 직접 한 번 더 맞춘다.
 *
 * 기본 동작과 같게 방금 넣은 글자(커서 바로 앞)부터 덜어 내고, 뒤쪽에 이미 써 둔 글은 건드리지 않는다.
 * 커서 위치를 모르면 끝에서 자른다.
 */
export function clipTextToMaxLength(
  value: string,
  maxLength: number,
  caret: number | null
): ClippedText {
  const end = caret == null ? value.length : Math.min(Math.max(caret, 0), value.length)
  const over = value.length - maxLength
  if (over <= 0) return { value, caret: end }

  const start = avoidSplittingPair(value, Math.max(0, end - over))
  const next = value.slice(0, start) + value.slice(end)
  if (next.length <= maxLength) return { value: next, caret: start }

  // 커서 앞 글자만으로 모자라면 나머지는 끝에서 덜어 낸다.
  return { value: next.slice(0, avoidSplittingPair(next, maxLength)), caret: start }
}
