import { EditorContent, useEditor } from '@tiptap/react'
import { useEffect, useMemo } from 'react'
import { createRichTextExtensions } from '../core/extensions'
import { getInitialEditorContent } from '../core/content'
import type { RichTextViewerProps } from './types'

/**
 * 읽기 전용 Rich Text — 에디터와 동일 extension·`.rich-text-content` 스타일.
 */
export function RichTextViewer({
  content: contentProp,
  markdown,
  contentFormat = 'markdown',
  className,
  extraExtensions,
  maxHeight = '403px',
  onEditor,
}: RichTextViewerProps) {
  const content = markdown ?? contentProp ?? ''

  const extensions = useMemo(
    // 읽기 전용 — 클릭(선택 트랜잭션)만으로 끝에 빈 단락이 붙어 높이가 바뀌지 않게 trailingNode를 끈다
    () => createRichTextExtensions({ openLinksOnClick: true, trailingNode: false, extraExtensions }),
    [extraExtensions]
  )

  const { content: editorContent, contentType } = useMemo(
    () => getInitialEditorContent(content, contentFormat),
    [content, contentFormat]
  )

  const editor = useEditor(
    {
      extensions,
      content: editorContent,
      contentType,
      editable: false,
      immediatelyRender: false,
      shouldRerenderOnTransaction: false,
      editorProps: {
        attributes: {
          class: 'rich-text-content',
        },
      },
    },
    [editorContent, contentType, extraExtensions]
  )

  useEffect(() => {
    onEditor?.(editor)
    return () => onEditor?.(null)
  }, [editor, onEditor])

  const rootClass = ['rich-text-viewer', className].filter(Boolean).join(' ')

  return (
    <div
      className={rootClass}
      style={maxHeight != null ? { maxHeight } : undefined}
      data-rich-text-viewer=""
    >
      <EditorContent editor={editor} />
    </div>
  )
}
