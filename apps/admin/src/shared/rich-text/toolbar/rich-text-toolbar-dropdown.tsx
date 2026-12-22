import { RtChevronDownIcon } from '@jakorea/rich-text/icons'
import type { EmojiCatalogItem } from '@jakorea/rich-text'
import { EMOJI_PICKER_COPY, useEmojiPicker } from '@jakorea/rich-text/react'
import { Dropdown, Input, type MenuProps } from 'antd'
import type { ReactNode } from 'react'

export type ToolbarDropdownProps = {
  label: ReactNode
  /** 트리거 앞 아이콘 (글꼴 T, 팔레트 등) */
  leadingIcon?: ReactNode
  /** 선택값이 있을 때 트리거에 표시 (예: H₁, 15) */
  valueLabel?: string
  menuItems?: MenuProps['items']
  disabled?: boolean
  open?: boolean
  onOpenChange?: (open: boolean) => void
  /** 색상·하이라이트 그리드 패널 */
  panel?: ReactNode
  /** 라벨 숨김 — 아이콘+chevron만 (줄간격·이모지·정렬·목록) */
  iconOnly?: boolean
  ariaLabel: string
}

export function ToolbarDropdown({
  label,
  leadingIcon,
  valueLabel,
  menuItems,
  disabled,
  open,
  onOpenChange,
  panel,
  iconOnly,
  ariaLabel,
}: ToolbarDropdownProps) {
  const trigger = (
    <button
      type="button"
      className={[
        'rich-text-toolbar__dropdown-trigger',
        'rt-toolbar-trigger',
        iconOnly
          ? 'rich-text-toolbar__dropdown-trigger--icon-only rt-toolbar-icon-control'
          : 'rich-text-toolbar__dropdown-trigger--labeled',
      ]
        .filter(Boolean)
        .join(' ')}
      disabled={disabled}
      aria-label={ariaLabel}
      aria-haspopup="menu"
      onMouseDown={event => event.preventDefault()}
    >
      {leadingIcon ? (
        <span className="rich-text-toolbar__dropdown-leading" aria-hidden>
          {leadingIcon}
        </span>
      ) : null}
      {!iconOnly ? (
        <span className="rich-text-toolbar__dropdown-label">
          {valueLabel ?? label}
        </span>
      ) : null}
      <RtChevronDownIcon className="rich-text-toolbar__dropdown-chevron" />
    </button>
  )

  if (panel) {
    return (
      <Dropdown
        trigger={['click']}
        disabled={disabled}
        open={open}
        onOpenChange={onOpenChange}
        destroyOnHidden
        getPopupContainer={() => document.body}
        popupRender={() => (
          <div
            className="rich-text-toolbar__dropdown-panel"
            onMouseDown={event => event.preventDefault()}
          >
            {panel}
          </div>
        )}
      >
        {trigger}
      </Dropdown>
    )
  }

  return (
    <Dropdown
      menu={menuItems ? { items: menuItems } : undefined}
      trigger={['click']}
      disabled={disabled}
      open={open}
      onOpenChange={onOpenChange}
      getPopupContainer={() => document.body}
      popupRender={originNode => (
        <div
          onMouseDown={event => {
            event.preventDefault()
            event.stopPropagation()
          }}
        >
          {originNode}
        </div>
      )}
    >
      {trigger}
    </Dropdown>
  )
}

export function ColorSwatchGrid({
  colors,
  activeValue,
  disabled,
  onPick,
  onClear,
  clearLabel = '기본값',
}: {
  colors: readonly { value: string; label: string }[]
  activeValue: string
  disabled?: boolean
  onPick: (value: string) => void
  onClear: () => void
  clearLabel?: string
}) {
  return (
    <div className="rich-text-toolbar__swatch-grid">
      <div className="rich-text-toolbar__swatch-row">
        {colors
          .filter(c => c.value)
          .map(color => (
            <button
              key={color.value}
              type="button"
              className={[
                'rich-text-toolbar__swatch',
                activeValue === color.value ? 'rich-text-toolbar__swatch--active' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              title={color.label}
              disabled={disabled}
              style={{ backgroundColor: color.value }}
              onMouseDown={event => event.preventDefault()}
              onClick={() => onPick(color.value)}
            />
          ))}
      </div>
      <button
        type="button"
        className="rich-text-toolbar__swatch-clear"
        disabled={disabled}
        onMouseDown={event => event.preventDefault()}
        onClick={onClear}
      >
        {clearLabel}
      </button>
    </div>
  )
}

export function EmojiPickerGrid({
  disabled,
  onPick,
}: {
  disabled?: boolean
  onPick: (item: EmojiCatalogItem) => void
}) {
  const {
    status,
    reload,
    query,
    setQuery,
    searching,
    results,
    sections,
    currentKey,
    setScrollContainer,
    registerSection,
    scrollToSection,
    handleScroll,
    remember,
  } = useEmojiPicker()

  const renderCell = (item: EmojiCatalogItem, keyPrefix: string) => (
    <button
      key={`${keyPrefix}-${item.unicode}`}
      type="button"
      className="rich-text-toolbar__emoji-cell"
      title={item.label}
      aria-label={item.label}
      disabled={disabled}
      role="option"
      aria-selected={false}
      onMouseDown={event => event.preventDefault()}
      onClick={() => {
        remember(item)
        onPick(item)
      }}
    >
      {item.unicode}
    </button>
  )

  return (
    <div className="rich-text-toolbar__emoji-picker">
      <Input
        size="small"
        placeholder={EMOJI_PICKER_COPY.searchPlaceholder}
        value={query}
        disabled={disabled}
        allowClear
        onChange={event => setQuery(event.target.value)}
        onMouseDown={event => event.stopPropagation()}
      />
      {status === 'ready' && !searching ? (
        <div className="rich-text-toolbar__emoji-tabs" role="tablist" aria-label="이모지 분류">
          {sections.map(section => (
            <button
              key={section.key}
              type="button"
              role="tab"
              aria-selected={section.key === currentKey}
              aria-label={section.label}
              title={section.label}
              className={[
                'rich-text-toolbar__emoji-tab',
                section.key === currentKey ? 'rich-text-toolbar__emoji-tab--active' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              onMouseDown={event => event.preventDefault()}
              onClick={() => scrollToSection(section.key)}
            >
              {section.icon}
            </button>
          ))}
        </div>
      ) : null}
      <div
        ref={setScrollContainer}
        className="rich-text-toolbar__emoji-scroll"
        onScroll={searching ? undefined : handleScroll}
      >
        {status === 'loading' ? (
          <p className="rich-text-toolbar__emoji-message">{EMOJI_PICKER_COPY.loading}</p>
        ) : null}
        {status === 'error' ? (
          <div className="rich-text-toolbar__emoji-message">
            <p>{EMOJI_PICKER_COPY.error}</p>
            <button
              type="button"
              className="rich-text-toolbar__emoji-retry"
              onMouseDown={event => event.preventDefault()}
              onClick={reload}
            >
              {EMOJI_PICKER_COPY.retry}
            </button>
          </div>
        ) : null}
        {status === 'ready' && searching ? (
          results.length > 0 ? (
            <div
              className="rich-text-toolbar__emoji-grid"
              role="listbox"
              aria-label={EMOJI_PICKER_COPY.searchResultLabel}
            >
              {results.map(item => renderCell(item, 'search'))}
            </div>
          ) : (
            <p className="rich-text-toolbar__emoji-message">{EMOJI_PICKER_COPY.noResult}</p>
          )
        ) : null}
        {status === 'ready' && !searching
          ? sections.map(section => (
              <section
                key={section.key}
                ref={registerSection(section.key)}
                className="rich-text-toolbar__emoji-section"
              >
                <h4 className="rich-text-toolbar__emoji-section-title">{section.label}</h4>
                <div className="rich-text-toolbar__emoji-grid" role="listbox" aria-label={section.label}>
                  {section.items.map(item => renderCell(item, section.key))}
                </div>
              </section>
            ))
          : null}
      </div>
    </div>
  )
}
