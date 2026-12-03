export type InquiryCategorySelectOption = { value: string; label: string }

export type InquiryCategoryOptionsStatus = 'loading' | 'error' | 'ready'

/** CMS에 사용 중인 문의 카테고리가 없을 때만 보이는 선택지. 등록 시 category를 보내지 않는다. */
export const INQUIRY_CATEGORY_NONE_VALUE = 'none'

export const INQUIRY_CATEGORY_NONE_OPTION: InquiryCategorySelectOption = {
  value: INQUIRY_CATEGORY_NONE_VALUE,
  label: '해당 없음',
}

/** Undefined is reserved for local preview; a remote empty list must stay empty. */
export function resolveInquiryCategoryOptions(
  remoteEnabled: boolean,
  serverOptions: readonly InquiryCategorySelectOption[],
): readonly InquiryCategorySelectOption[] | undefined {
  return remoteEnabled ? serverOptions : undefined
}

export function isInquiryCategorySelectable(
  category: string,
  options: readonly InquiryCategorySelectOption[],
): boolean {
  return Boolean(category) && options.some(option => option.value === category)
}

/**
 * 작성 모달의 카테고리 선택지와 상태.
 * 조회는 됐는데 CMS에 사용 중인 카테고리가 없으면 [해당 없음] 하나만 두고 선택·등록을 막지 않는다.
 */
export function resolveInquiryCategorySelect(
  fetching: boolean,
  pending: boolean,
  failed: boolean,
  serverOptions: readonly InquiryCategorySelectOption[],
): { status: InquiryCategoryOptionsStatus; options: readonly InquiryCategorySelectOption[] } {
  if (fetching || pending) return { status: 'loading', options: serverOptions }
  if (failed) return { status: 'error', options: serverOptions }
  return {
    status: 'ready',
    options: serverOptions.length > 0 ? serverOptions : [INQUIRY_CATEGORY_NONE_OPTION],
  }
}
