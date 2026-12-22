/**
 * 글자 수 제한(maxLength) 보강 — 한글 조합 입력
 *
 * 브라우저 기본 maxLength는 한글 조합 중인 마지막 글자를 막지 못해 한도보다 1자 더 들어간다.
 * antd Input·TextArea는 `count.exceedFormatter`가 있을 때만 조합이 끝난 뒤 한도로 잘라 준다.
 * 글자 수 표시(show)는 켜지 않는다.
 */

type CountConfig = {
  max?: number
  exceedFormatter?: (value: string, config: { max: number }) => string
}

const cutToMax = (value: string, { max }: { max: number }) => value.slice(0, max)

export function resolveMaxLengthCount<T extends CountConfig>(
  maxLength: number | undefined,
  count: T | undefined
): T | CountConfig | undefined {
  if (count) return count
  if (typeof maxLength !== 'number' || !Number.isFinite(maxLength) || maxLength <= 0) return undefined
  return { max: maxLength, exceedFormatter: cutToMax }
}
