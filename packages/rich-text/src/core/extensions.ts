/**
 * JaKorea Rich Text — Tiptap **MIT / 무료(open-source) extension만** 사용.
 *
 * @see https://tiptap.dev/docs/editor/getting-started/overview
 */
import type { Extensions } from '@tiptap/core'
import { Color } from '@tiptap/extension-color'
import Dropcursor from '@tiptap/extension-dropcursor'
import { FontFamily } from '@tiptap/extension-font-family'
import { Link } from '@tiptap/extension-link'
import { Placeholder } from '@tiptap/extension-placeholder'
import { Table, TableCell, TableHeader, TableRow } from '@tiptap/extension-table'
import TextAlign from '@tiptap/extension-text-align'
import Underline from '@tiptap/extension-underline'
import { Markdown } from '@tiptap/markdown'
import StarterKit from '@tiptap/starter-kit'
import { RichTextEmoji } from './emoji-extension'
import { createRichTextFileHandler } from './file-handler-extension'
import { FontSize } from './font-size-extension'
import { LineHeight } from './line-height-extension'
import {
  RichTextHeading,
  RichTextHighlight,
  RichTextImageResize,
  RichTextParagraph,
  RichTextStyledBlockHtml,
  RichTextStyledInlineHtml,
  RichTextTextStyle,
  RichTextYoutube,
} from './markdown-serializers'
import { createVisualImageResize } from './visual-image-resize'
import { RawHtmlBlock } from './raw-html-block'
import { RichTextSuperscript } from './superscript-extension'
import type { CreateRichTextExtensionsOptions, RichTextDisabledFeature } from './types'

export function createRichTextExtensions(
  options: CreateRichTextExtensionsOptions = {}
): Extensions {
  const {
    placeholder,
    openLinksOnClick = false,
    trailingNode = true,
    preset = 'full',
    extraExtensions,
    getResolveImageSrc,
    visualImagePosition = false,
    disabledFeatures = [],
  } = options
  const isFull = preset === 'full'
  const off = (feature: RichTextDisabledFeature) => disabledFeatures.includes(feature)

  const extensions: Extensions = [
    StarterKit.configure({
      paragraph: false,
      heading: false,
      dropcursor: false,
      link: false,
      underline: false,
      ...(trailingNode ? {} : { trailingNode: false as const }),
      ...(off('horizontalRule') ? { horizontalRule: false as const } : {}),
    }),
    Dropcursor.configure({
      color: 'var(--rt-dropcursor, #01A1AF)',
      width: 2,
    }),
    RichTextParagraph,
    RichTextHeading.configure({ levels: off('heading1') ? [2, 3] : [1, 2, 3] }),
    RichTextTextStyle,
    RichTextStyledInlineHtml,
    RichTextStyledBlockHtml,
    ...(off('fontFamily') ? [] : [FontFamily]),
    ...(off('fontSize') ? [] : [FontSize]),
    ...(off('lineHeight') ? [] : [LineHeight]),
    ...(off('textColor') ? [] : [Color.configure({ types: ['textStyle'] })]),
    ...(off('highlight') ? [] : [RichTextHighlight]),
    ...(off('textAlign')
      ? []
      : [
          TextAlign.configure({
            types: ['heading', 'paragraph'],
            alignments: ['left', 'center', 'right', 'justify'],
          }),
        ]),
    Underline,
    Link.configure({
      openOnClick: openLinksOnClick,
      autolink: true,
      linkOnPaste: true,
    }),
    visualImagePosition ? createVisualImageResize() : RichTextImageResize,
    RichTextYoutube,
    // 모든 뷰어가 렌더하도록 항상 등록. 삽입 메뉴는 앱 툴바에서 선택적으로 노출
    RawHtmlBlock,
    ...(off('table')
      ? []
      : [
          Table.configure({
            resizable: false,
          }),
          TableRow,
          TableHeader,
          TableCell,
        ]),
    Markdown,
  ]

  if (isFull) {
    extensions.push(
      ...(off('superscript') ? [] : [RichTextSuperscript]),
      RichTextEmoji,
      createRichTextFileHandler(getResolveImageSrc, {
        requireImageFilesOnDrop: visualImagePosition,
      }),
    )
  }

  if (placeholder?.trim()) {
    extensions.push(
      Placeholder.configure({
        placeholder,
        emptyEditorClass: 'is-editor-empty',
        // false면 Tiptap 3.27은 화면에 보이는 범위만 계산해 문구를 붙인다.
        // 모달이 열리는 확대 애니메이션 중에 범위를 재면 빈 첫 문단이 빠진 채 고정돼 문구가 안 보일 수 있다.
        // 문구는 빈 에디터 첫 문단에만 보이므로(CSS) 커서 문단 기준(true)이어도 보이는 결과는 같다.
        showOnlyCurrent: true,
      })
    )
  }

  if (extraExtensions?.length) {
    extensions.push(...extraExtensions)
  }

  return extensions
}
