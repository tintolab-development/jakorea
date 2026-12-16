import type { EmojiCatalogItem } from '@jakorea/rich-text'
import { EMOJI_PICKER_COPY, useEmojiPicker } from '@jakorea/rich-text/react'
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { PFButton, PFText, PFTextInput } from '@/shared/ui'
import { PfChevronDown } from './pf-rich-text-toolbar-toggle'
import styles from './pf-rich-text-toolbar.module.css'

export type PfToolbarMenuDivider = { type: 'divider'; key: string }
export type PfToolbarMenuCommand = {
  key: string
  label: string
  onClick: () => void
  disabled?: boolean
}
export type PfToolbarMenuItem = PfToolbarMenuDivider | PfToolbarMenuCommand

function isPfToolbarMenuDivider(item: PfToolbarMenuItem): item is PfToolbarMenuDivider {
  return 'type' in item && item.type === 'divider'
}

type PfToolbarDropdownProps = {
  label: string
  valueLabel?: string
  leadingIcon?: ReactNode
  iconOnly?: boolean
  disabled?: boolean
  ariaLabel: string
  menuItems?: PfToolbarMenuItem[]
  panel?: ReactNode
}

export function PfToolbarDropdown({
  label,
  valueLabel,
  leadingIcon,
  iconOnly,
  disabled,
  ariaLabel,
  menuItems,
  panel,
}: PfToolbarDropdownProps) {
  const [open, setOpen] = useState(false)
  const [panelStyle, setPanelStyle] = useState<{ top: number; left: number }>({
    top: 0,
    left: 0,
  })
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    if (!open || !triggerRef.current) return
    const rect = triggerRef.current.getBoundingClientRect()
    setPanelStyle({
      top: rect.bottom + 4,
      left: rect.left,
    })
  }, [open])

  useEffect(() => {
    if (!open) return
    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node
      if (rootRef.current?.contains(target)) return
      if (panelRef.current?.contains(target)) return
      setOpen(false)
    }
    document.addEventListener('mousedown', handlePointerDown)
    return () => document.removeEventListener('mousedown', handlePointerDown)
  }, [open])

  const panelNode =
    open && typeof document !== 'undefined'
      ? createPortal(
          <div
            ref={panelRef}
            className={styles.dropdownPanel}
            style={{
              position: 'fixed',
              top: panelStyle.top,
              left: panelStyle.left,
              zIndex: 1100,
            }}
            role="menu"
            onMouseDown={event => event.preventDefault()}
          >
            {panel ??
              menuItems?.map(item =>
                isPfToolbarMenuDivider(item) ? (
                  <div
                    key={item.key}
                    className={styles.dropdownDivider}
                    role="separator"
                  />
                ) : (
                  <button
                    key={item.key}
                    type="button"
                    className={styles.dropdownItem}
                    role="menuitem"
                    disabled={item.disabled}
                    onMouseDown={event => event.preventDefault()}
                    onClick={() => {
                      if (item.disabled) return
                      item.onClick()
                      setOpen(false)
                    }}
                  >
                    {item.label}
                  </button>
                )
              )}
          </div>,
          document.body
        )
      : null

  return (
    <div ref={rootRef} className={styles.dropdown}>
      <button
        ref={triggerRef}
        type="button"
        className={[
          styles.trigger,
          'rt-toolbar-trigger',
          iconOnly ? `${styles.triggerIconOnly} rt-toolbar-icon-control` : styles.triggerLabeled,
        ]
          .filter(Boolean)
          .join(' ')}
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="menu"
        aria-expanded={open}
        onMouseDown={event => event.preventDefault()}
        onClick={() => setOpen(prev => !prev)}
      >
        {leadingIcon ? (
          <span className={styles.triggerLeading} aria-hidden>
            {leadingIcon}
          </span>
        ) : null}
        {!iconOnly ? (
          <span className={styles.triggerLabel}>{valueLabel ?? label}</span>
        ) : null}
        <PfChevronDown />
      </button>
      {panelNode}
    </div>
  )
}

export function PfColorSwatchGrid({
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
    <div className={styles.swatchGrid}>
      <div className={styles.swatchRow}>
        {colors
          .filter(color => color.value)
          .map(color => (
            <button
              key={color.value}
              type="button"
              className={[
                styles.swatch,
                activeValue === color.value ? styles.swatchActive : '',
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
        className={styles.swatchClear}
        disabled={disabled}
        onMouseDown={event => event.preventDefault()}
        onClick={onClear}
      >
        {clearLabel}
      </button>
    </div>
  )
}

export function PfEmojiPickerGrid({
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
      className={styles.emojiCell}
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
    <div className={styles.emojiPicker}>
      {/* 패널이 mousedown 기본 동작을 막아 두므로, 검색 칸은 눌러서 입력할 수 있게 전파를 끊는다 */}
      <div onMouseDown={event => event.stopPropagation()}>
        <PFTextInput
          size="medium"
          placeholder={EMOJI_PICKER_COPY.searchPlaceholder}
          value={query}
          disabled={disabled}
          onChange={event => setQuery(event.target.value)}
        />
      </div>
      {status === 'ready' && !searching ? (
        <div className={styles['emoji-tabs']} role="tablist" aria-label="이모지 분류">
          {sections.map(section => (
            <button
              key={section.key}
              type="button"
              role="tab"
              aria-selected={section.key === currentKey}
              aria-label={section.label}
              title={section.label}
              className={[
                styles['emoji-tab'],
                section.key === currentKey ? styles['emoji-tab-active'] : undefined,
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
        className={styles['emoji-scroll']}
        onScroll={searching ? undefined : handleScroll}
      >
        {status === 'loading' ? (
          <div className={styles['emoji-message']}>
            <PFText typo="bd-sm-rg" color="neutral-cool-600">
              {EMOJI_PICKER_COPY.loading}
            </PFText>
          </div>
        ) : null}
        {status === 'error' ? (
          <div className={styles['emoji-message']}>
            <PFText typo="bd-sm-rg" color="neutral-cool-600">
              {EMOJI_PICKER_COPY.error}
            </PFText>
            <PFButton
              type="button"
              size="small"
              variant="tertiary"
              onMouseDown={event => event.preventDefault()}
              onClick={reload}
            >
              {EMOJI_PICKER_COPY.retry}
            </PFButton>
          </div>
        ) : null}
        {status === 'ready' && searching ? (
          results.length > 0 ? (
            <div
              className={styles.emojiGrid}
              role="listbox"
              aria-label={EMOJI_PICKER_COPY.searchResultLabel}
            >
              {results.map(item => renderCell(item, 'search'))}
            </div>
          ) : (
            <div className={styles['emoji-message']}>
              <PFText typo="bd-sm-rg" color="neutral-cool-600">
                {EMOJI_PICKER_COPY.noResult}
              </PFText>
            </div>
          )
        ) : null}
        {status === 'ready' && !searching
          ? sections.map(section => (
              <section
                key={section.key}
                ref={registerSection(section.key)}
                className={styles['emoji-section']}
              >
                <PFText
                  as="h4"
                  typo="caption-sb"
                  color="neutral-cool-600"
                  className={styles['emoji-section-title']}
                >
                  {section.label}
                </PFText>
                <div className={styles.emojiGrid} role="listbox" aria-label={section.label}>
                  {section.items.map(item => renderCell(item, section.key))}
                </div>
              </section>
            ))
          : null}
      </div>
    </div>
  )
}
