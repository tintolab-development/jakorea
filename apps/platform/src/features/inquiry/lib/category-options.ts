export type InquiryCategorySelectOption = { value: string; label: string }

export type InquiryCategoryOptionsStatus = 'loading' | 'error' | 'empty' | 'ready'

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

export function inquiryCategoryOptionsStatus(
  fetching: boolean,
  pending: boolean,
  failed: boolean,
  options: readonly InquiryCategorySelectOption[],
): InquiryCategoryOptionsStatus {
  if (fetching || pending) return 'loading'
  if (failed) return 'error'
  return options.length > 0 ? 'ready' : 'empty'
}
